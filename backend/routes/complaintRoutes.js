const express = require('express');
const router = express.Router();
const { 
  createComplaint, 
  getComplaints, 
  getAssignedComplaints, 
  updateComplaintStatus, 
  submitFeedback 
} = require('../controllers/complaintController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.route('/')
  .post(protect, upload.single('image'), createComplaint)
  .get(protect, getComplaints);

router.route('/assigned')
  .get(protect, getAssignedComplaints);

router.route('/:id/status')
  .put(protect, upload.single('image'), updateComplaintStatus);

router.route('/:id/feedback')
  .put(protect, submitFeedback);

module.exports = router;
