const { understandComplaint, summarizeComplaint, chatWithAssistant } = require('../ai-agents/complaint/complaintAgent');
const Complaint = require('../models/Complaint');

// @desc    Understand a complaint's text (Gemini validation test route)
// @route   POST /api/ai/understand
// @access  Private
const understandRoute = async (req, res, next) => {
  try {
    const { title, description } = req.body;
    if (!title || !description) {
      res.status(400);
      throw new Error('Title and description are required');
    }

    const result = await understandComplaint(title, description);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// @desc    Chat with the AI concierge assistant
// @route   POST /api/ai/chat
// @access  Private
const chatRoute = async (req, res, next) => {
  try {
    const { chatHistory, userMessage } = req.body;
    if (!userMessage) {
      res.status(400);
      throw new Error('userMessage is required');
    }

    const history = Array.isArray(chatHistory) ? chatHistory : [];
    const response = await chatWithAssistant(history, userMessage, req.user._id);
    res.json({ response });
  } catch (error) {
    next(error);
  }
};

// @desc    Summarize a complaint's details
// @route   POST /api/ai/summary
// @access  Private
const summaryRoute = async (req, res, next) => {
  try {
    const { description, complaintId } = req.body;
    let textToSummarize = description;

    if (complaintId) {
      const complaint = await Complaint.findById(complaintId);
      if (complaint) {
        textToSummarize = complaint.description;
      }
    }

    if (!textToSummarize) {
      res.status(400);
      throw new Error('Description or complaintId is required');
    }

    const summary = await summarizeComplaint(textToSummarize, complaintId);
    res.json({ summary });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  understandRoute,
  chatRoute,
  summaryRoute
};
