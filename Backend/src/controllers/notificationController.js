const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');

const getActorId = (user) => String(user?.id || user?._id || '');

// @desc    List notifications for authenticated user
// @route   GET /api/notifications
// @access  Private
const getMyNotifications = async (req, res) => {
  const actorId = getActorId(req.user);
  if (!mongoose.isValidObjectId(actorId)) {
    return res.status(200).json({
      success: true,
      unreadCount: 0,
      notifications: []
    });
  }

  const notifications = await Notification.find({ user: actorId })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  res.status(200).json({
    success: true,
    unreadCount,
    notifications
  });
};

// @desc    Mark a single notification as read
// @route   PATCH /api/notifications/:id/read
// @access  Private
const markNotificationRead = async (req, res) => {
  const actorId = getActorId(req.user);
  const notification = await Notification.findById(req.params.id);

  if (!notification) {
    throw new AppError('Notification not found', 404);
  }

  if (notification.user.toString() !== actorId) {
    throw new AppError('Forbidden: You do not have permission to update this notification', 403);
  }

  if (!notification.isRead) {
    notification.isRead = true;
    await notification.save();
  }

  res.status(200).json({
    success: true,
    notification
  });
};

// @desc    Mark all notifications as read for authenticated user
// @route   PATCH /api/notifications/read-all
// @access  Private
const markAllNotificationsRead = async (req, res) => {
  const actorId = getActorId(req.user);
  if (mongoose.isValidObjectId(actorId)) {
    await Notification.updateMany({ user: actorId, isRead: false }, { $set: { isRead: true } });
  }

  res.status(200).json({
    success: true,
    message: 'All notifications marked as read'
  });
};

module.exports = {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead
};
