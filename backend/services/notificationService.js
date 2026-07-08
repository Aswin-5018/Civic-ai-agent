const Notification = require('../models/Notification');

const createNotification = async (userId, title, message, type = 'info') => {
  try {
    const notification = await Notification.create({
      user: userId,
      title,
      message,
      type
    });
    return notification;
  } catch (error) {
    console.error('Failed to create notification:', error);
    return null;
  }
};

module.exports = { createNotification };
