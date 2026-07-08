const Department = require('../models/Department');
const User = require('../models/User');
const Officer = require('../models/Officer');
const bcrypt = require('bcryptjs');

const seedDepartments = async () => {
  try {
    const count = await Department.countDocuments();
    let currentDepts = [];
    if (count === 0) {
      const defaultDepts = [
        { name: 'Road Department', description: 'Handles road maintenance, potholes, and sidewalks.' },
        { name: 'Water Supply', description: 'Handles water leakage, pipelines, and water distribution.' },
        { name: 'Sanitation', description: 'Handles garbage collection, recycling, and street sweeping.' },
        { name: 'Electricity', description: 'Handles street lights, power grids, and electrical infrastructure.' },
        { name: 'Drainage', description: 'Handles storm drainage, sewage backup, and wastewater gutters.' },
        { name: 'Public Health', description: 'Handles health inspections, sanitation checks, and pest control.' },
        { name: 'Parks & Recreation', description: 'Handles public parks, playgrounds, gardens, and community trees.' }
      ];

      currentDepts = await Department.insertMany(defaultDepts);
      console.log('Predefined 7 departments seeded successfully.');
    } else {
      currentDepts = await Department.find({});
    }

    // Seed default officers if they do not exist
    const officerCount = await Officer.countDocuments();
    if (officerCount === 0) {
      console.log('Seeding default department officers...');
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('password123', salt);

      // Coordinates around Bangalore center
      const centerLat = 12.9716;
      const centerLng = 77.5946;

      for (let i = 0; i < currentDepts.length; i++) {
        const dept = currentDepts[i];
        const deptKey = dept.name.toLowerCase().replace(/[^a-z]/g, '');
        const email = `officer.${deptKey}@example.com`;
        
        // Check if user already exists
        let user = await User.findOne({ email });
        if (!user) {
          user = await User.create({
            name: `Officer ${dept.name}`,
            email,
            password: hashedPassword,
            role: 'officer',
            phone: '123-456-7890',
            address: `${dept.name} HQ`
          });
        }

        // Create officer profile with coordinates slightly offset
        const latOffset = (Math.random() - 0.5) * 0.02;
        const lngOffset = (Math.random() - 0.5) * 0.02;

        await Officer.create({
          user: user._id,
          department: dept._id,
          status: 'active',
          latitude: centerLat + latOffset,
          longitude: centerLng + lngOffset
        });

        console.log(`Seeded default officer for ${dept.name}: ${email} / password123`);
      }
    }
  } catch (error) {
    console.error('Error seeding departments and officers:', error);
  }
};

module.exports = { seedDepartments };
