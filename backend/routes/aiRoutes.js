const express = require('express');
const router = express.Router();
const { understandRoute, chatRoute, summaryRoute } = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');

router.post('/understand', protect, understandRoute);
router.post('/chat', protect, chatRoute);
router.post('/summary', protect, summaryRoute);

module.exports = router;
