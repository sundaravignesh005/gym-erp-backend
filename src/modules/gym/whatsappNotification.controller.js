const whatsappNotificationService = require('./whatsappNotification.service');
const { success } = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');

/**
 * Get all WhatsApp notifications
 */
exports.getNotifications = asyncHandler(async (req, res) => {
  const result = await whatsappNotificationService.getNotifications({}, req.query);

  success(res, {
    data: result.notifications,
    message: 'Notifications retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * Get notification by ID
 */
exports.getNotificationById = asyncHandler(async (req, res) => {
  const notification = await whatsappNotificationService.getNotificationById(req.params.id);

  success(res, { data: notification, message: 'Notification retrieved successfully' });
});

/**
 * Get notification statistics
 */
exports.getNotificationStats = asyncHandler(async (req, res) => {
  const stats = await whatsappNotificationService.getNotificationStats();

  success(res, { data: stats, message: 'Notification statistics retrieved successfully' });
});

/**
 * Send welcome message manually
 */
exports.sendWelcomeMessage = asyncHandler(async (req, res) => {
  const { memberId } = req.body;
  
  const notification = await whatsappNotificationService.sendWelcomeMessage(memberId);
  
  if (!notification) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Cannot send notification: member consent is disabled or the number is invalid',
    });
  }

  success(res, {
    data: notification,
    message: 'Demo welcome notification recorded. No WhatsApp message was delivered.',
  });
});

/**
 * Send payment pending message
 */
exports.sendPaymentPendingMessage = asyncHandler(async (req, res) => {
  const { memberId, amount, dueDate } = req.body;
  
  const notification = await whatsappNotificationService.sendPaymentPendingMessage(
    memberId,
    amount,
    dueDate
  );
  
  if (!notification) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Cannot send notification: member consent is disabled or the number is invalid',
    });
  }

  success(res, {
    data: notification,
    message: 'Demo payment-pending notification recorded. No WhatsApp message was delivered.',
  });
});

/**
 * Send birthday message
 */
exports.sendBirthdayMessage = asyncHandler(async (req, res) => {
  const { memberId } = req.body;
  
  const notification = await whatsappNotificationService.sendBirthdayMessage(memberId);
  
  if (!notification) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Cannot send notification: member consent is disabled or the number is invalid',
    });
  }

  success(res, {
    data: notification,
    message: 'Demo birthday notification recorded. No WhatsApp message was delivered.',
  });
});

/**
 * Process birthday notifications (cron endpoint)
 */
exports.processBirthdayNotifications = asyncHandler(async (req, res) => {
  const results = await whatsappNotificationService.processBirthdayNotifications();

  success(res, {
    data: results,
    message: `Created ${results.length} birthday demo records. No WhatsApp messages were delivered.`,
  });
});
