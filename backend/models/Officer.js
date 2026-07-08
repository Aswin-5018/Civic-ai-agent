const mongoose = require('mongoose');

const OfficerSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  },
  lastAssignedAt: {
    type: Date,
    default: Date.now
  },
  activeComplaintsCount: {
    type: Number,
    default: 0
  },
  resolvedComplaintsCount: {
    type: Number,
    default: 0
  },
  latitude: {
    type: Number,
    default: null
  },
  longitude: {
    type: Number,
    default: null
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Officer', OfficerSchema);
