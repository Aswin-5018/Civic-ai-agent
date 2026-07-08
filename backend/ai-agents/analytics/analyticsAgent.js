const Analytics = require('../../models/Analytics');
const Complaint = require('../../models/Complaint');

/**
 * Recalculates and updates the Analytics collection for a department on a given day.
 * @param {string} departmentId - The MongoDB ObjectId of the department.
 * @param {Date|string} date - The date of interest.
 */
const updateAnalyticsForDeptAndDate = async (departmentId, date) => {
  if (!departmentId) return;

  const targetDate = new Date(date);
  targetDate.setHours(0, 0, 0, 0);

  const nextDate = new Date(targetDate);
  nextDate.setDate(nextDate.getDate() + 1);

  try {
    // 1. Count complaints created on targetDate for this department
    const totalCount = await Complaint.countDocuments({
      department: departmentId,
      createdAt: { $gte: targetDate, $lt: nextDate }
    });

    // 2. Count complaints marked Completed on targetDate for this department
    const resolvedComplaintsList = await Complaint.find({
      department: departmentId,
      status: 'Completed',
      updatedAt: { $gte: targetDate, $lt: nextDate }
    });

    const resolvedCount = resolvedComplaintsList.length;

    // 3. Calculate average resolution time
    let totalResolutionTimeMs = 0;
    resolvedComplaintsList.forEach((c) => {
      if (c.resolutionTimeMs) {
        totalResolutionTimeMs += c.resolutionTimeMs;
      }
    });

    const avgResolutionTimeMs = resolvedCount > 0 ? totalResolutionTimeMs / resolvedCount : 0;

    // 4. Update or Insert (upsert) the daily stats for the department
    await Analytics.findOneAndUpdate(
      { date: targetDate, department: departmentId },
      {
        totalComplaints: totalCount,
        resolvedComplaints: resolvedCount,
        avgResolutionTimeMs: avgResolutionTimeMs
      },
      { upsert: true, new: true }
    );

    console.log(`Analytics Agent: Successfully updated stats for Department ${departmentId} on ${targetDate.toLocaleDateString()}`);
  } catch (error) {
    console.error('Analytics Agent error in updateAnalyticsForDeptAndDate:', error);
  }
};

/**
 * Runs a standalone test of the Analytics Agent using mock data if needed, or queries active records.
 */
const runAnalyticsTest = async () => {
  console.log('Running Analytics Agent independent test...');
  const testDeptId = '507f1f77bcf86cd799439011'; // Mock or default Dept ObjectId
  await updateAnalyticsForDeptAndDate(testDeptId, new Date());
  return true;
};

module.exports = {
  updateAnalyticsForDeptAndDate,
  runAnalyticsTest
};
