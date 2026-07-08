const Department = require('../models/Department');

// @desc    Get all active departments
// @route   GET /api/departments
// @access  Public (so users can select when registering officers)
const getDepartments = async (req, res, next) => {
  try {
    const departments = await Department.find({ status: 'active' });
    res.json(departments);
  } catch (error) {
    next(error);
  }
};

module.exports = { getDepartments };
