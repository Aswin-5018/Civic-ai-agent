const mongoose = require('mongoose');

const ComplaintSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    default: null
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    default: null
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', null],
    default: null
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical', null],
    default: null
  },
  summary: {
    type: String,
    default: null
  },
  location: {
    latitude: {
      type: Number,
      required: true
    },
    longitude: {
      type: Number,
      required: true
    },
    address: {
      type: String,
      default: ''
    }
  },
  gpsLocation: {
    latitude: {
      type: Number,
      default: null
    },
    longitude: {
      type: Number,
      default: null
    }
  },
  wardNumber: {
    type: String,
    required: true
  },
  citizen: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['submitted', 'assigned', 'accepted', 'arrived', 'in_progress', 'Completed', 'closed', 'needs_manual_review'],
    default: 'submitted'
  },
  imageUrl: {
    type: String,
    default: null
  },
  beforeImageUrl: {
    type: String,
    default: null
  },
  resolutionProofImageUrl: {
    type: String,
    default: null
  },
  resolutionText: {
    type: String,
    default: null
  },
  resolutionTimeMs: {
    type: Number,
    default: null
  },
  assignedOfficer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  feedback: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Feedback',
    default: null
  },
  expectedResolutionDate: {
    type: Date,
    default: null
  },
  aiSuggestedResolution: {
    type: String,
    default: null
  },
  statusHistory: [{
    status: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

ComplaintSchema.index({ citizen: 1 });
ComplaintSchema.index({ assignedOfficer: 1 });
ComplaintSchema.index({ status: 1 });

module.exports = mongoose.model('Complaint', ComplaintSchema);
