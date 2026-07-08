const Complaint = require('../models/Complaint');
const User = require('../models/User');
const { createNotification } = require('./notificationService');

const runSlaChecks = async () => {
  try {
    const now = new Date();
    
    // Find open complaints that exceeded expected resolution date and have not been escalated yet
    const breached = await Complaint.find({
      status: { $in: ['submitted', 'assigned', 'in_progress'] },
      expectedResolutionDate: { $lte: now },
      priority: { $ne: 'critical' } // Only escalate if priority isn't critical yet
    }).populate('assignedOfficer');

    if (breached.length === 0) {
      return;
    }

    console.log(`SLA Checker: Found ${breached.length} overdue grievances. Starting escalation...`);

    // Fetch all admins to notify
    const admins = await User.find({ role: 'admin' });

    for (const complaint of breached) {
      complaint.priority = 'critical';
      complaint.statusHistory.push({ status: complaint.status, timestamp: new Date() }); // log the priority change timing
      await complaint.save();

      console.log(`SLA Checker: Escalated complaint "${complaint.title}" (ID: ${complaint._id}) to Critical.`);

      // 1. Notify the citizen
      await createNotification(
        complaint.citizen,
        'SLA Overdue: Grievance Escalated',
        `Your grievance "${complaint.title}" has exceeded its SLA resolution window. We have escalated it to critical priority.`,
        'escalation'
      );

      // 2. Notify the assigned officer (if any)
      if (complaint.assignedOfficer) {
        await createNotification(
          complaint.assignedOfficer._id,
          'SLA Breach Warning',
          `Grievance "${complaint.title}" is overdue and has breached the SLA. Priority upgraded to critical.`,
          'escalation'
        );
      }

      // 3. Notify all admins
      for (const admin of admins) {
        await createNotification(
          admin._id,
          'SLA Escalation Alert',
          `Complaint "${complaint.title}" has breached its SLA target. Officer assigned: ${complaint.assignedOfficer ? complaint.assignedOfficer.name : 'None'}`,
          'escalation'
        );
      }
    }
  } catch (error) {
    console.error('SLA background checker failed:', error);
  }
};

const startSlaChecker = () => {
  console.log('SLA Background Checker service initialized (interval: 1 min).');
  // Run checks immediately on start, then every 1 minute
  runSlaChecks();
  setInterval(runSlaChecks, 60000);
};

module.exports = { startSlaChecker, runSlaChecks };
