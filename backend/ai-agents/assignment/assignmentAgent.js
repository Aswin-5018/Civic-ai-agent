const Officer = require('../../models/Officer');
const Complaint = require('../../models/Complaint');

const assignOfficerToComplaint = async (complaintId) => {
  try {
    const complaint = await Complaint.findById(complaintId);
    if (!complaint) {
      console.error(`Assignment Agent: Complaint ${complaintId} not found`);
      return;
    }

    if (!complaint.department) {
      console.log(`Assignment Agent: Complaint ${complaintId} has no routed department. Skipping auto-assignment.`);
      return;
    }

    // 1. Find all active officers in the routed department
    const officers = await Officer.find({ 
      department: complaint.department,
      status: 'active'
    }).populate('user');

    if (officers.length === 0) {
      console.log(`Assignment Agent: No active officers found for department ${complaint.department}. Complaint is marked for manual review/assignment.`);
      complaint.status = 'needs_manual_review';
      await complaint.save();
      return;
    }

    // Helper to calculate distance in km using Haversine formula
    const getDistance = (lat1, lon1, lat2, lon2) => {
      if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) {
        return Infinity;
      }
      const R = 6371; // Earth radius in km
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLon = (lon2 - lon1) * Math.PI / 180;
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };

    // 2. Count active/open complaints (assigned or in_progress) for each officer and calculate distance
    const officerWorkloads = await Promise.all(
      officers.map(async (officer) => {
        const count = await Complaint.countDocuments({
          assignedOfficer: officer.user._id,
          status: { $in: ['assigned', 'in_progress'] }
        });

        const compLat = complaint.location ? complaint.location.latitude : null;
        const compLng = complaint.location ? complaint.location.longitude : null;
        const distance = getDistance(compLat, compLng, officer.latitude, officer.longitude);

        return {
          officer,
          count,
          distance,
          lastAssignedAt: officer.lastAssignedAt ? new Date(officer.lastAssignedAt).getTime() : 0
        };
      })
    );

    // 3. Sort workload: primary by count (ascending), secondary by proximity distance (ascending), tertiary by lastAssignedAt (ascending)
    officerWorkloads.sort((a, b) => {
      if (a.count !== b.count) {
        return a.count - b.count;
      }
      if (a.distance !== b.distance) {
        return a.distance - b.distance;
      }
      return a.lastAssignedAt - b.lastAssignedAt;
    });

    const chosen = officerWorkloads[0].officer;

    // 4. Update complaint assignment details
    complaint.assignedOfficer = chosen.user._id;
    complaint.status = 'assigned';
    complaint.statusHistory.push({ status: 'assigned', timestamp: new Date() });
    await complaint.save();

    // 5. Update officer last assigned timestamp and stats
    chosen.lastAssignedAt = new Date();
    chosen.activeComplaintsCount = officerWorkloads[0].count + 1;
    await chosen.save();

    console.log(`Assignment Agent: Auto-assigned complaint ${complaintId} to officer ${chosen.user.name} (Dept: ${complaint.department}).`);
  } catch (error) {
    console.error(`Assignment Agent failed for complaint ${complaintId}:`, error);
  }
};

module.exports = { assignOfficerToComplaint };
