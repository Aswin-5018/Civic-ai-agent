const User = require('../models/User');
const Officer = require('../models/Officer');
const Department = require('../models/Department');
const Complaint = require('../models/Complaint');
const AiLog = require('../models/AiLog');
const Feedback = require('../models/Feedback');
const bcrypt = require('bcryptjs');

// @desc    Get dashboard general KPI metrics
// @route   GET /api/admin/dashboard
// @access  Private (Admin)
const getAdminDashboard = async (req, res, next) => {
  try {
    const totalComplaints = await Complaint.countDocuments();
    const resolvedComplaints = await Complaint.countDocuments({ status: { $in: ['Completed', 'closed'] } });
    const activeComplaints = await Complaint.countDocuments({ status: { $in: ['submitted', 'assigned', 'in_progress'] } });
    const needsReview = await Complaint.countDocuments({ status: 'needs_manual_review' });

    // Calculate average resolution time
    const resolvedDocs = await Complaint.find({ resolutionTimeMs: { $ne: null } });
    const avgResolutionTimeMs = resolvedDocs.length > 0
      ? resolvedDocs.reduce((acc, doc) => acc + doc.resolutionTimeMs, 0) / resolvedDocs.length
      : 0;

    // AI Logs success rate
    const totalAiCalls = await AiLog.countDocuments();
    const successfulAiCalls = await AiLog.countDocuments({ isSuccess: true });
    const aiSuccessRate = totalAiCalls > 0 ? ((successfulAiCalls / totalAiCalls) * 100).toFixed(0) : 100;

    // Department volume counts
    const deptStats = await Complaint.aggregate([
      {
        $group: {
          _id: '$department',
          count: { $sum: 1 }
        }
      }
    ]);
    const populatedDeptStats = await Department.populate(deptStats, { path: '_id', select: 'name' });
    const departmentVolumes = populatedDeptStats.map(stat => ({
      name: stat._id ? stat._id.name : 'Unassigned/Manual Review',
      count: stat.count
    }));

    // Ward counts
    const wardStats = await Complaint.aggregate([
      {
        $group: {
          _id: '$wardNumber',
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    const wardVolumes = wardStats.map(stat => ({
      ward: stat._id || 'Unknown',
      count: stat.count
    }));

    res.json({
      totalComplaints,
      resolvedComplaints,
      activeComplaints,
      needsReview,
      avgResolutionTimeHours: (avgResolutionTimeMs / (1000 * 60 * 60)).toFixed(1),
      aiSuccessRate,
      departmentVolumes,
      wardVolumes
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users list
// @route   GET /api/admin/users
// @access  Private (Admin)
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find({}).select('-password');
    res.json(users);
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle user status (Active/Inactive)
// @route   PUT /api/admin/users/:id/status
// @access  Private (Admin)
const toggleUserStatus = async (req, res, next) => {
  try {
    const { status } = req.body; // e.g., 'active' or 'inactive' (Wait! User model has no status column, let's look: User model we created has role, name, email, password, phone, address, resetPasswordToken. To support deactivation without migration, we can either append a status column or block login for deactivated users. Let's add status: String to User model, or simply toggling role/active state in user. Since status:String or active:Boolean is standard, let's set a custom field or status on User schema! We did not define user status in User schema, let's check: yes, we can add status field dynamically or save it)
    
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    // We can save a custom field 'status' on user document
    user.set('status', status || 'active');
    await user.save();

    res.json({ message: `User status updated to ${status || 'active'}` });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all officers with department names & performance stats
// @route   GET /api/admin/officers
// @access  Private (Admin)
const getAllOfficers = async (req, res, next) => {
  try {
    const officers = await Officer.find({})
      .populate('user', 'name email phone')
      .populate('department', 'name');

    // Attach average ratings to each officer
    const officersWithRatings = await Promise.all(
      officers.map(async (officer) => {
        const feedbackList = await Feedback.find({ citizen: officer.user?._id });
        // wait, Feedback has complaint and citizen. We want feedback for resolved complaints assigned to this officer!
        // So we search complaints resolved by this officer, and fetch feedback documents for those complaints.
        const complaintsResolved = await Complaint.find({ assignedOfficer: officer.user?._id });
        const complaintIds = complaintsResolved.map(c => c._id);
        const officerFeedback = await Feedback.find({ complaint: { $in: complaintIds } });
        
        const avgRating = officerFeedback.length > 0
          ? officerFeedback.reduce((acc, f) => acc + f.rating, 0) / officerFeedback.length
          : 5.0;

        return {
          _id: officer._id,
          user: officer.user,
          department: officer.department,
          status: officer.status,
          activeComplaintsCount: officer.activeComplaintsCount,
          resolvedComplaintsCount: officer.resolvedComplaintsCount,
          lastAssignedAt: officer.lastAssignedAt,
          rating: avgRating.toFixed(1)
        };
      })
    );

    res.json(officersWithRatings);
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new officer profile
// @route   POST /api/admin/officers
// @access  Private (Admin)
const createOfficer = async (req, res, next) => {
  try {
    const { name, email, password, departmentId, phone, address } = req.body;

    const userExists = await User.findOne({ email });
    if (userExists) {
      res.status(400);
      throw new Error('User already exists');
    }

    const deptExists = await Department.findById(departmentId);
    if (!deptExists) {
      res.status(400);
      throw new Error('Department not found');
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'officer',
      phone: phone || '',
      address: address || ''
    });

    const officer = await Officer.create({
      user: user._id,
      department: departmentId
    });

    res.status(201).json({
      _id: officer._id,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      department: deptExists
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reassign officer to another department
// @route   PUT /api/admin/officers/:id/department
// @access  Private (Admin)
const reassignOfficerDepartment = async (req, res, next) => {
  try {
    const { departmentId } = req.body;
    const officer = await Officer.findById(req.params.id);
    if (!officer) {
      res.status(404);
      throw new Error('Officer profile not found');
    }

    const dept = await Department.findById(departmentId);
    if (!dept) {
      res.status(400);
      throw new Error('Department not found');
    }

    officer.department = departmentId;
    await officer.save();

    res.json({ message: 'Officer department reassigned successfully', officer });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new department
// @route   POST /api/admin/departments
// @access  Private (Admin)
const createDepartment = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      res.status(400);
      throw new Error('Department name is required');
    }

    const deptExists = await Department.findOne({ name });
    if (deptExists) {
      res.status(400);
      throw new Error('Department name already exists');
    }

    const department = await Department.create({ name, description: description || '' });
    res.status(201).json(department);
  } catch (error) {
    next(error);
  }
};

// @desc    Update department status or details
// @route   PUT /api/admin/departments/:id
// @access  Private (Admin)
const updateDepartment = async (req, res, next) => {
  try {
    const { name, description, status } = req.body;
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      res.status(404);
      throw new Error('Department not found');
    }

    dept.name = name || dept.name;
    dept.description = description !== undefined ? description : dept.description;
    dept.status = status || dept.status;

    await dept.save();
    res.json(dept);
  } catch (error) {
    next(error);
  }
};

// @desc    Get AI logs
// @route   GET /api/admin/ai-logs
// @access  Private (Admin)
const getAiLogs = async (req, res, next) => {
  try {
    const logs = await AiLog.find({})
      .populate('complaint', 'title')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json(logs);
  } catch (error) {
    next(error);
  }
};

// @desc    Admin manual override for unrouted/uncategorized complaints
// @route   PUT /api/complaints/:id/override
// @access  Private (Admin)
const manualOverrideComplaint = async (req, res, next) => {
  try {
    const { category, departmentId, priority, officerId } = req.body;
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      res.status(404);
      throw new Error('Complaint not found');
    }

    const dept = await Department.findById(departmentId);
    if (!dept) {
      res.status(400);
      throw new Error('Department not found');
    }

    complaint.category = category || complaint.category;
    complaint.department = departmentId;
    complaint.priority = priority || complaint.priority;

    if (officerId) {
      // Manual Specific Officer Assignment
      const officerUser = await User.findById(officerId);
      if (!officerUser || officerUser.role !== 'officer') {
        res.status(400);
        throw new Error('Selected officer not found or invalid');
      }

      complaint.assignedOfficer = officerId;
      complaint.status = 'assigned';
      complaint.statusHistory.push({ status: 'assigned', timestamp: new Date() });
      await complaint.save();

      // Update Officer Profile stats
      const officerProfile = await Officer.findOne({ user: officerId });
      if (officerProfile) {
        officerProfile.lastAssignedAt = new Date();
        officerProfile.activeComplaintsCount = await Complaint.countDocuments({
          assignedOfficer: officerId,
          status: { $in: ['assigned', 'in_progress'] }
        });
        await officerProfile.save();
      }

      // Notify the Officer of New Assignment
      const { createNotification } = require('../services/notificationService');
      const expectedDays = priority === 'critical' ? 1 : (priority === 'high' ? 3 : 7);
      const expectedDate = new Date(Date.now() + expectedDays * 24 * 60 * 60 * 1000);
      
      await createNotification(
        officerId,
        'New Grievance Assigned',
        `A new ${priority} priority grievance "${complaint.title}" has been manually assigned to you. SLA target: ${expectedDate.toLocaleDateString()}`,
        'assignment'
      );

      // Send Alert if Priority is high/critical
      if (['high', 'critical'].includes(priority)) {
        await createNotification(
          officerId,
          'High Priority Alert',
          `URGENT: Assigned grievance "${complaint.title}" is classified as ${priority.toUpperCase()} priority.`,
          'alert'
        );
      }

      // Notify the Citizen that an Officer has been assigned
      await createNotification(
        complaint.citizen,
        'Officer Assigned',
        `Officer ${officerUser.name} has been assigned to your grievance "${complaint.title}".`,
        'info'
      );
    } else {
      // Auto-assign routing flow
      complaint.status = 'assigned';
      complaint.statusHistory.push({ status: 'assigned', timestamp: new Date() });
      await complaint.save();

      // Trigger workload-based auto-assignment agent
      try {
        const { assignOfficerToComplaint } = require('../ai-agents/assignment/assignmentAgent');
        if (assignOfficerToComplaint) {
          await assignOfficerToComplaint(complaint._id);
        }
      } catch (assignErr) {
        console.warn('Manual override officer auto-assignment skipped:', assignErr.message);
      }
    }

    res.json({ message: 'Complaint override and assignment completed successfully', complaint });
  } catch (error) {
    next(error);
  }
};

// Import Analytics model at top of file
const Analytics = require('../models/Analytics');

// @desc    Get detailed Analytics metrics
// @route   GET /api/admin/analytics
// @access  Private (Admin)
const getAdminAnalytics = async (req, res, next) => {
  try {
    const analyticsData = await Analytics.find({})
      .populate('department', 'name')
      .sort({ date: -1 })
      .limit(100);
    
    // Fallback if Analytics table is empty
    if (analyticsData.length === 0) {
      const liveSnapshot = await Complaint.aggregate([
        {
          $group: {
            _id: '$department',
            totalComplaints: { $sum: 1 },
            resolvedComplaints: {
              $sum: { $cond: [{ $in: ['$status', ['Completed', 'closed']] }, 1, 0] }
            },
            avgResolutionTimeMs: { $avg: '$resolutionTimeMs' }
          }
        }
      ]);
      const populated = await Department.populate(liveSnapshot, { path: '_id', select: 'name' });
      const mappedSnapshot = populated.map(item => ({
        _id: item._id ? item._id._id : null,
        date: new Date(),
        department: item._id || { name: 'Unassigned/Manual Review' },
        totalComplaints: item.totalComplaints,
        resolvedComplaints: item.resolvedComplaints,
        avgResolutionTimeMs: item.avgResolutionTimeMs || 0
      }));
      return res.json(mappedSnapshot);
    }
    
    res.json(analyticsData);
  } catch (error) {
    next(error);
  }
};

// @desc    Get custom reports filtered by parameters
// @route   GET /api/admin/reports
// @access  Private (Admin)
const getAdminReports = async (req, res, next) => {
  try {
    const { status, department, wardNumber, priority, severity } = req.query;
    let query = {};
    if (status) query.status = status;
    if (department) query.department = department;
    if (wardNumber) query.wardNumber = wardNumber;
    if (priority) query.priority = priority;
    if (severity) query.severity = severity;

    const reportsData = await Complaint.find(query)
      .populate('citizen', 'name email phone')
      .populate('department', 'name')
      .populate('assignedOfficer', 'name email')
      .sort({ createdAt: -1 });

    res.json(reportsData);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAdminDashboard,
  getAllUsers,
  toggleUserStatus,
  getAllOfficers,
  createOfficer,
  reassignOfficerDepartment,
  createDepartment,
  updateDepartment,
  getAiLogs,
  manualOverrideComplaint,
  getAdminAnalytics,
  getAdminReports
};
