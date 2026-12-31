const express = require('express');
const router = express.Router();
const whatsappNotificationController = require('./whatsappNotification.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// Get notification stats
router.get(
  '/stats',
  authorize('ADMIN', 'STAFF'),
  whatsappNotificationController.getNotificationStats
);

// Get all notifications
router.get(
  '/',
  authorize('ADMIN', 'STAFF'),
  whatsappNotificationController.getNotifications
);

// Get notification by ID
router.get(
  '/:id',
  authorize('ADMIN', 'STAFF'),
  whatsappNotificationController.getNotificationById
);

// Manual trigger endpoints (for testing/admin use)
router.post(
  '/send/welcome',
  authorize('ADMIN', 'STAFF'),
  whatsappNotificationController.sendWelcomeMessage
);

router.post(
  '/send/payment-pending',
  authorize('ADMIN', 'STAFF'),
  whatsappNotificationController.sendPaymentPendingMessage
);

router.post(
  '/send/birthday',
  authorize('ADMIN', 'STAFF'),
  whatsappNotificationController.sendBirthdayMessage
);

// Cron job endpoint
router.post(
  '/process/birthdays',
  authorize('ADMIN'),
  whatsappNotificationController.processBirthdayNotifications
);

module.exports = router;
