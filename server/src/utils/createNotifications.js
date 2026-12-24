const Notification = require('../models/Notification');

async function createNotification({ recipient, sender, type, message, link = '' }) {
  // Don't notify users about their own actions
  if (!recipient || (sender && String(recipient) === String(sender))) {
    return null;
  }

  return Notification.create({
    recipient,
    sender: sender || null,
    type,
    message,
    link,
  });
}

module.exports = { createNotification };