const mongoose = require('mongoose');

const AiLogSchema = new mongoose.Schema({
  complaint: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Complaint',
    default: null
  },
  promptType: {
    type: String,
    default: 'unknown'
  },
  inputPrompt: {
    type: String,
    required: true
  },
  rawOutput: {
    type: String,
    default: ''
  },
  responseTimeMs: {
    type: Number,
    default: 0
  },
  isSuccess: {
    type: Boolean,
    required: true
  },
  errorMsg: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('AiLog', AiLogSchema);
