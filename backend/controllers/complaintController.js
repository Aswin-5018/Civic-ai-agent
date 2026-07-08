const Complaint = require('../models/Complaint');
const Feedback = require('../models/Feedback');
const Officer = require('../models/Officer');
const { uploadToCloudinary } = require('../services/cloudinaryService');
const { runPlannerPipeline } = require('../ai-agents/planner/plannerAgent');
const { createNotification } = require('../services/notificationService');

// @desc    Submit a new complaint
// @route   POST /api/complaints
// @access  Private (Citizen)
const createComplaint = async (req, res, next) => {
  try {
    const { title, description, latitude, longitude, address, wardNumber, gpsLatitude, gpsLongitude } = req.body;

    if (!title || !description || !latitude || !longitude || !wardNumber) {
      res.status(400);
      throw new Error('Title, description, latitude, longitude, and ward number are required');
    }

    let imageUrl = null;
    if (req.file) {
      imageUrl = await uploadToCloudinary(req.file.path);
    }

    const complaint = await Complaint.create({
      title,
      description,
      location: {
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        address: address || ''
      },
      gpsLocation: {
        latitude: gpsLatitude ? parseFloat(gpsLatitude) : null,
        longitude: gpsLongitude ? parseFloat(gpsLongitude) : null
      },
      wardNumber,
      citizen: req.user._id,
      imageUrl,
      // AI fields explicitly null initially
      category: null,
      department: null,
      severity: null,
      priority: null,
      summary: null,
      status: 'submitted',
      statusHistory: [{ status: 'submitted', timestamp: new Date() }]
    });

    // Notify citizen about grievance receipt
    await createNotification(
      req.user._id,
      'Grievance Registered',
      `Your grievance "${title}" has been successfully recorded on the platform. AI routing is in progress.`,
      'info'
    );

    // Run AI Decision Planner asynchronously (non-blocking)
    runPlannerPipeline(complaint._id);
    
    res.status(201).json(complaint);
  } catch (error) {
    next(error);
  }
};

// @desc    Get complaints (Securely restricted by role)
// @route   GET /api/complaints
// @access  Private (Citizen, Officer, Admin)
const getComplaints = async (req, res, next) => {
  try {
    let query = {};

    // Filter by role
    if (req.user.role === 'citizen') {
      query.citizen = req.user._id;
    } else if (req.user.role === 'officer') {
      query.assignedOfficer = req.user._id;
    }
    // Admin sees all complaints (no filter)

    // Optional status filter
    if (req.query.status) {
      query.status = req.query.status;
    }

    const complaints = await Complaint.find(query)
      .populate('citizen', 'name email')
      .populate('department', 'name')
      .populate('assignedOfficer', 'name email')
      .populate('feedback')
      .sort({ createdAt: -1 });

    res.json(complaints);
  } catch (error) {
    next(error);
  }
};

// @desc    Get assigned complaints (Dedicated route for Officers)
// @route   GET /api/complaints/assigned
// @access  Private (Officer)
const getAssignedComplaints = async (req, res, next) => {
  try {
    if (req.user.role !== 'officer') {
      res.status(403);
      throw new Error('Access denied: Officer role required');
    }

    const complaints = await Complaint.find({ assignedOfficer: req.user._id })
      .populate('citizen', 'name email phone')
      .populate('department', 'name')
      .populate('feedback')
      .sort({ createdAt: -1 });

    res.json(complaints);
  } catch (error) {
    next(error);
  }
};

// @desc    Update complaint status (Secure transition machine)
// @route   PUT /api/complaints/:id/status
// @access  Private (Officer, Citizen)
const updateComplaintStatus = async (req, res, next) => {
  try {
    const { status, resolutionText } = req.body;
    const complaintId = req.params.id;

    const complaint = await Complaint.findById(complaintId);
    if (!complaint) {
      res.status(404);
      throw new Error('Complaint not found');
    }

    // Role checks
    // Officers can only update complaints assigned to them
    if (req.user.role === 'officer' && (!complaint.assignedOfficer || complaint.assignedOfficer.toString() !== req.user._id.toString())) {
      res.status(403);
      throw new Error('Not authorized to access or modify this complaint');
    }

    // Citizens can only close or reopen Completed complaints
    if (req.user.role === 'citizen') {
      if (complaint.citizen.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('Not authorized to modify this complaint');
      }
      if (status !== 'closed' && status !== 'accepted') {
        res.status(400);
        throw new Error('Citizens can only close or reopen Completed complaints');
      }
    }

    // Validate state transitions
    const currentStatus = complaint.status;
    const allowedTransitions = {
      'submitted': ['assigned', 'needs_manual_review'],
      'assigned': ['accepted'],
      'accepted': ['arrived'],
      'arrived': ['in_progress'],
      'in_progress': ['Completed'],
      'Completed': ['closed', 'accepted'], // transition to accepted when reopened
      'closed': [],
      'needs_manual_review': ['assigned']
    };

    if (!allowedTransitions[currentStatus] || !allowedTransitions[currentStatus].includes(status)) {
      res.status(400);
      throw new Error(`Invalid status transition from ${currentStatus} to ${status}`);
    }

    // Accept flow: transitions assigned -> accepted
    if (status === 'accepted') {
      await createNotification(
        complaint.citizen,
        'Grievance Accepted',
        `An officer has accepted your grievance: "${complaint.title}".`,
        'status_change'
      );
    }

    // Arrived flow: transitions accepted -> arrived
    if (status === 'arrived') {
      await createNotification(
        complaint.citizen,
        'Officer Arrived at Location',
        `The officer has arrived at the location for your grievance: "${complaint.title}".`,
        'status_change'
      );
    }

    // Start work flow: transitions arrived -> in_progress (requires before-image)
    if (status === 'in_progress' && currentStatus === 'arrived') {
      let beforeImageUrl = null;
      if (req.file) {
        beforeImageUrl = await uploadToCloudinary(req.file.path);
      } else {
        res.status(400);
        throw new Error('Before Image proof file is required to start work');
      }

      complaint.beforeImageUrl = beforeImageUrl;

      await createNotification(
        complaint.citizen,
        'Work Started',
        `Work has started on your grievance: "${complaint.title}".`,
        'status_change'
      );
    }

    // If updating to Completed, require After-Image proof and text notes
    if (status === 'Completed') {
      if (!resolutionText) {
        res.status(400);
        throw new Error('Resolution notes are required to resolve complaint');
      }
      
      let afterImageUrl = null;
      if (req.file) {
        afterImageUrl = await uploadToCloudinary(req.file.path);
      } else {
        res.status(400);
        throw new Error('Resolution proof image file (after-image) is required');
      }
      
      complaint.resolutionProofImageUrl = afterImageUrl;
      complaint.resolutionText = resolutionText;
      complaint.resolutionTimeMs = Date.now() - new Date(complaint.createdAt).getTime();

      // Update Officer stats
      const officerProfile = await Officer.findOne({ user: req.user._id });
      if (officerProfile) {
        officerProfile.resolvedComplaintsCount += 1;
        if (officerProfile.activeComplaintsCount > 0) {
          officerProfile.activeComplaintsCount -= 1;
        }
        await officerProfile.save();
      }

      // Notify citizen about resolution
      await createNotification(
        complaint.citizen,
        'Grievance Resolved',
        `Your grievance "${complaint.title}" has been resolved by the officer. Resolution notes: "${resolutionText}"`,
        'status_change'
      );

      // Notify Admins about Completion
      try {
        const User = require('../models/User');
        const admins = await User.find({ role: 'admin' });
        for (const admin of admins) {
          await createNotification(
            admin._id,
            'Complaint Completed',
            `Grievance "${complaint.title}" has been marked Completed by the officer.`,
            'info'
          );
        }
      } catch (err) {
        console.error('Failed to notify admins of Completed complaint:', err);
      }
    }

    // Reopen flow: Reverts Completed to accepted
    if (currentStatus === 'Completed' && status === 'accepted') {
      // Re-increment officer workload
      const officerProfile = await Officer.findOne({ user: complaint.assignedOfficer });
      if (officerProfile) {
        officerProfile.activeComplaintsCount += 1;
        if (officerProfile.resolvedComplaintsCount > 0) {
          officerProfile.resolvedComplaintsCount -= 1;
        }
        await officerProfile.save();
      }
      
      // Clear previous resolution fields
      complaint.resolutionProofImageUrl = null;
      complaint.resolutionText = null;
      complaint.resolutionTimeMs = null;
      complaint.beforeImageUrl = null;

      // Notify officer that ticket is reopened
      if (complaint.assignedOfficer) {
        await createNotification(
          complaint.assignedOfficer,
          'Grievance Reopened',
          `The citizen has reopened the resolved grievance: "${complaint.title}". Please re-investigate.`,
          'alert'
        );
      }
    }

    // Closed notification
    if (status === 'closed') {
      if (complaint.assignedOfficer) {
        await createNotification(
          complaint.assignedOfficer,
          'Complaint Closed',
          `The citizen has confirmed resolution and closed the grievance: "${complaint.title}".`,
          'info'
        );
      }
    }

    complaint.status = status;
    complaint.statusHistory.push({ status, timestamp: new Date() });
    await complaint.save();

    // Trigger Analytics Update
    try {
      const { updateAnalyticsForDeptAndDate } = require('../ai-agents/analytics/analyticsAgent');
      await updateAnalyticsForDeptAndDate(complaint.department, complaint.createdAt);
    } catch (analyticsErr) {
      console.warn('Analytics update failed in status update:', analyticsErr.message);
    }

    res.json(complaint);
  } catch (error) {
    next(error);
  }
};

// @desc    Submit feedback/rating on resolved complaint
// @route   PUT /api/complaints/:id/feedback
// @access  Private (Citizen)
const submitFeedback = async (req, res, next) => {
  try {
    const { rating, comment, reopen } = req.body;
    const complaintId = req.params.id;

    if (!rating && !reopen) {
      res.status(400);
      throw new Error('Rating is required unless reopening');
    }

    const complaint = await Complaint.findById(complaintId);
    if (!complaint) {
      res.status(404);
      throw new Error('Complaint not found');
    }

    // Verify ownership
    if (complaint.citizen.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to submit feedback for this complaint');
    }

    // Must be Completed to leave feedback (server-side gate check)
    if (complaint.status !== 'Completed') {
      res.status(400);
      throw new Error('Feedback can only be submitted for Completed complaints');
    }

    let feedback = null;
    if (rating) {
      // Upsert feedback
      feedback = await Feedback.findOneAndUpdate(
        { complaint: complaintId },
        {
          citizen: req.user._id,
          rating: Number(rating),
          comment: comment || ''
        },
        { new: true, upsert: true }
      );

      // Save feedback reference to the complaint
      complaint.feedback = feedback._id;
      await complaint.save();

      // Notify Admins about Feedback Received
      try {
        const User = require('../models/User');
        const admins = await User.find({ role: 'admin' });
        for (const admin of admins) {
          await createNotification(
            admin._id,
            'Feedback Received',
            `Citizen left a ${rating}-star review for grievance "${complaint.title}".`,
            'info'
          );
        }
      } catch (err) {
        console.error('Failed to notify admins of feedback:', err);
      }
    }

    // Handle optional reopen flag
    if (reopen) {
      complaint.status = 'accepted';
      complaint.statusHistory.push({ status: 'accepted', timestamp: new Date() });

      // Re-increment officer workload
      if (complaint.assignedOfficer) {
        const officerProfile = await Officer.findOne({ user: complaint.assignedOfficer });
        if (officerProfile) {
          officerProfile.activeComplaintsCount += 1;
          if (officerProfile.resolvedComplaintsCount > 0) {
            officerProfile.resolvedComplaintsCount -= 1;
          }
          await officerProfile.save();
        }
      }

      // Clear previous resolution fields
      complaint.resolutionProofImageUrl = null;
      complaint.resolutionText = null;
      complaint.resolutionTimeMs = null;
      complaint.beforeImageUrl = null;

      await complaint.save();

      // Notify officer that ticket is reopened
      if (complaint.assignedOfficer) {
        await createNotification(
          complaint.assignedOfficer,
          'Grievance Reopened',
          `The citizen has reopened the grievance: "${complaint.title}". Please re-investigate.`,
          'alert'
        );
      }
    } else {
      // If citizen didn't reopen, auto-close the complaint
      complaint.status = 'closed';
      complaint.statusHistory.push({ status: 'closed', timestamp: new Date() });
      await complaint.save();
    }

    // Trigger Analytics Update
    try {
      const { updateAnalyticsForDeptAndDate } = require('../ai-agents/analytics/analyticsAgent');
      await updateAnalyticsForDeptAndDate(complaint.department, complaint.createdAt);
    } catch (analyticsErr) {
      console.warn('Analytics update failed in feedback:', analyticsErr.message);
    }

    res.json({
      message: reopen ? 'Grievance reopened successfully' : 'Feedback submitted successfully',
      feedback
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createComplaint,
  getComplaints,
  getAssignedComplaints,
  updateComplaintStatus,
  submitFeedback
};
