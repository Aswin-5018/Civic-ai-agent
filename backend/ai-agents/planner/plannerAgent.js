const { understandComplaint } = require('../complaint/complaintAgent');
const { calculatePriority } = require('../priority/priorityAgent');
const { mapCategoryToDepartment } = require('../department/departmentAgent');
const Complaint = require('../../models/Complaint');
const { createNotification } = require('../../services/notificationService');

// Helper to add days to date
const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

// Main Planner workflow orchestrator
const runPlannerPipeline = async (complaintId) => {
  try {
    const complaint = await Complaint.findById(complaintId);
    if (!complaint) {
      console.error(`Planner: Complaint not found with id ${complaintId}`);
      return;
    }

    console.log(`Planner starting for complaint ${complaintId}: "${complaint.title}"`);

    // 1. Run Gemini Understanding
    const aiAnalysis = await understandComplaint(complaint.title, complaint.description, complaintId);

    // 2. Deterministic Priority calculation
    const computedPriority = calculatePriority(
      aiAnalysis.category,
      aiAnalysis.severity,
      complaint.title,
      complaint.description
    );

    // 3. Deterministic Department routing
    const departmentId = await mapCategoryToDepartment(aiAnalysis.category);

    // 4. Calculate expected resolution date based on priority
    let expectedDays = 7; // fallback medium
    if (computedPriority === 'critical') expectedDays = 1;
    else if (computedPriority === 'high') expectedDays = 3;
    else if (computedPriority === 'medium') expectedDays = 7;
    else if (computedPriority === 'low') expectedDays = 14;

    const expectedDate = addDays(complaint.createdAt, expectedDays);

    // Update Complaint Document
    complaint.category = aiAnalysis.category;
    complaint.department = departmentId;
    complaint.severity = aiAnalysis.severity;
    complaint.priority = computedPriority;
    complaint.summary = aiAnalysis.summary;
    complaint.aiSuggestedResolution = aiAnalysis.aiSuggestedResolution;
    complaint.expectedResolutionDate = expectedDate;

    // Check if department was mapped successfully, else flag for manual review
    if (!departmentId) {
      complaint.status = 'needs_manual_review';
    }

    await complaint.save();
    console.log(`Planner pipeline completed successfully for complaint ${complaintId}. routed Department: ${departmentId ? 'Matched' : 'Flagged for Review'}`);

    // Trigger Notification to citizen about classification
    await createNotification(
      complaint.citizen,
      'Complaint Classified',
      `Your grievance "${complaint.title}" is classified under "${complaint.category}" and queued for resolution. Expected by: ${expectedDate.toLocaleDateString()}`,
      'info'
    );

    // Trigger Analytics Update
    try {
      const { updateAnalyticsForDeptAndDate } = require('../analytics/analyticsAgent');
      if (departmentId) {
        await updateAnalyticsForDeptAndDate(departmentId, complaint.createdAt);
      }
    } catch (analyticsErr) {
      console.warn('Analytics update skipped in planner:', analyticsErr.message);
    }

    // Workload-based Officer Assignment trigger
    try {
      const { assignOfficerToComplaint } = require('../assignment/assignmentAgent');
      if (assignOfficerToComplaint) {
        await assignOfficerToComplaint(complaintId);
        
        // Refetch complaint to get assigned officer details
        const updatedComplaint = await Complaint.findById(complaintId).populate('assignedOfficer');
        if (updatedComplaint && updatedComplaint.assignedOfficer) {
          // Notify the officer
          await createNotification(
            updatedComplaint.assignedOfficer,
            'New Grievance Assigned',
            `A new ${updatedComplaint.priority} priority grievance "${updatedComplaint.title}" has been assigned to you. SLA target: ${expectedDate.toLocaleDateString()}`,
            'assignment'
          );
        }
      }
    } catch (assignErr) {
      console.warn('Officer assignment step skipped or not yet wired:', assignErr.message);
    }

  } catch (error) {
    console.error(`Planner pipeline error on complaint ${complaintId}:`, error);
    
    // Defensive graceful degradation: mark for manual review instead of throwing
    try {
      await Complaint.findByIdAndUpdate(complaintId, {
        status: 'needs_manual_review'
      });
    } catch (dbErr) {
      console.error('Failed to flag complaint for manual review in DB:', dbErr);
    }
  }
};

module.exports = { runPlannerPipeline };
