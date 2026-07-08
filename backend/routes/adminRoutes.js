const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

// Lock all admin routes with protect & authorize('admin')
router.use(protect);
router.use(authorize('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/users', getAllUsers);
router.put('/users/:id/status', toggleUserStatus);
router.get('/officers', getAllOfficers);
router.post('/officers', createOfficer);
router.put('/officers/:id/department', reassignOfficerDepartment);
router.post('/departments', createDepartment);
router.put('/departments/:id', updateDepartment);
router.get('/ai-logs', getAiLogs);
router.get('/analytics', getAdminAnalytics);
router.get('/reports', getAdminReports);
router.put('/complaints/:id/override', manualOverrideComplaint);

module.exports = router;
