const Department = require('../../models/Department');

const mapCategoryToDepartment = async (category) => {
  const mapping = {
    'Road Damage': 'Road Department',
    'Water Leakage': 'Water Supply',
    'Street Light Failure': 'Electricity',
    'Garbage Overflow': 'Sanitation',
    'Drainage Issue': 'Drainage',
    'Public Health Issue': 'Public Health',
    'Tree Fall': 'Parks & Recreation',
    'Park Maintenance': 'Parks & Recreation'
  };

  const deptName = mapping[category] || 'Sanitation';
  
  try {
    const dept = await Department.findOne({ name: deptName });
    if (dept) {
      return dept._id;
    }
    
    // Lazy fallback: get any department if specific one is missing
    const firstDept = await Department.findOne();
    return firstDept ? firstDept._id : null;
  } catch (error) {
    console.error('Error in department matching mapping:', error);
    return null;
  }
};

module.exports = { mapCategoryToDepartment };
