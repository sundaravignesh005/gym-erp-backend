const notificationService = require('./notification.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   POST /api/v1/gym/notifications
 * @desc    Create notification
 * @access  Private (Admin)
 */
const createNotification = asyncHandler(async (req, res) => {
  const notification = await notificationService.createNotification(req.body);
  success(res, {
    data: notification,
    message: 'Notification created successfully',
    statusCode: 201,
  });
});

/**
 * @route   GET /api/v1/gym/notifications
 * @desc    Get notifications
 * @access  Private
 */
const getNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.getNotifications({}, req.query);
  success(res, {
    data: result.notifications,
    message: 'Notifications retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * @route   GET /api/v1/gym/notifications/:id
 * @desc    Get notification by ID
 * @access  Private
 */
const getNotificationById = asyncHandler(async (req, res) => {
  const notification = await notificationService.getNotificationById(
    req.params.id
  );
  success(res, {
    data: notification,
    message: 'Notification retrieved successfully',
  });
});

/**
 * @route   PATCH /api/v1/gym/notifications/:id/read
 * @desc    Mark notification as read
 * @access  Private
 */
const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(req.params.id);
  success(res, {
    data: notification,
    message: 'Notification marked as read',
  });
});

/**
 * @route   PATCH /api/v1/gym/notifications/mark-all-read
 * @desc    Mark all notifications as read
 * @access  Private
 */
const markAllAsRead = asyncHandler(async (req, res) => {
  const { recipient, recipientModel } = req.body;
  const result = await notificationService.markAllAsRead(
    recipient,
    recipientModel
  );
  success(res, {
    data: result,
    message: 'All notifications marked as read',
  });
});

/**
 * @route   DELETE /api/v1/gym/notifications/:id
 * @desc    Delete notification
 * @access  Private
 */
const deleteNotification = asyncHandler(async (req, res) => {
  await notificationService.deleteNotification(req.params.id);
  success(res, {
    data: null,
    message: 'Notification deleted successfully',
  });
});

/**
 * @route   GET /api/v1/gym/notifications/unread-count
 * @desc    Get unread notification count
 * @access  Private
 */
const getUnreadCount = asyncHandler(async (req, res) => {
  const { recipient, recipientModel } = req.query;
  const count = await notificationService.getUnreadCount(
    recipient,
    recipientModel
  );
  success(res, {
    data: { count },
    message: 'Unread count retrieved successfully',
  });
});

module.exports = {
  createNotification,
  getNotifications,
  getNotificationById,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getUnreadCount,
};
