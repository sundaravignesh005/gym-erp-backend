const Notification = require('./notification.model');
const ApiError = require('../../utils/ApiError');

/**
 * Create notification
 */
async function createNotification(data) {
  const notification = new Notification(data);
  await notification.save();
  return notification.populate('recipient');
}

/**
 * Create bulk notifications
 */
async function createBulkNotifications(notificationsData) {
  const notifications = await Notification.insertMany(notificationsData);
  return notifications;
}

/**
 * Get notifications with filters
 */
async function getNotifications(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'sentAt',
    sortOrder = 'desc',
    recipient,
    recipientModel,
    type,
    isRead,
    priority,
  } = options;

  const query = { ...filters };

  if (recipient) query.recipient = recipient;
  if (recipientModel) query.recipientModel = recipientModel;
  if (type) query.type = type;
  if (isRead !== undefined) query.isRead = isRead === 'true';
  if (priority) query.priority = priority;

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const notifications = await Notification.find(query)
    .populate('recipient')
    .sort(sort)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Notification.countDocuments(query);

  return {
    notifications,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get notification by ID
 */
async function getNotificationById(notificationId) {
  const notification = await Notification.findById(notificationId).populate(
    'recipient'
  );

  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }

  return notification;
}

/**
 * Mark notification as read
 */
async function markAsRead(notificationId) {
  const notification = await Notification.findById(notificationId);

  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }

  return notification.markAsRead();
}

/**
 * Mark all notifications as read for a user
 */
async function markAllAsRead(recipient, recipientModel) {
  const result = await Notification.updateMany(
    { recipient, recipientModel, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  return result;
}

/**
 * Delete notification
 */
async function deleteNotification(notificationId) {
  const notification = await Notification.findById(notificationId);

  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }

  await notification.deleteOne();
  return notification;
}

/**
 * Get unread count for user
 */
async function getUnreadCount(recipient, recipientModel) {
  const count = await Notification.countDocuments({
    recipient,
    recipientModel,
    isRead: false,
  });

  return count;
}

/**
 * Send membership expiry notifications
 */
async function sendMembershipExpiryNotifications(memberships) {
  const notifications = memberships.map((membership) => ({
    recipient: membership.member._id,
    recipientModel: 'Member',
    type: 'MEMBERSHIP_EXPIRY',
    title: 'Membership Expiring Soon',
    message: `Your ${membership.plan.name} membership expires on ${new Date(
      membership.endDate
    ).toLocaleDateString()}. Please renew to continue enjoying our services.`,
    priority: 'HIGH',
    relatedModel: 'Membership',
    relatedId: membership._id,
    actionUrl: `/memberships/${membership._id}`,
  }));

  return createBulkNotifications(notifications);
}

/**
 * Send payment reminder notifications
 */
async function sendPaymentReminders(members) {
  const notifications = members.map((member) => ({
    recipient: member._id,
    recipientModel: 'Member',
    type: 'PAYMENT_REMINDER',
    title: 'Payment Reminder',
    message: `You have pending payments. Please clear your dues at the earliest.`,
    priority: 'HIGH',
    relatedModel: 'Member',
    relatedId: member._id,
    actionUrl: `/payments`,
  }));

  return createBulkNotifications(notifications);
}

/**
 * Send booking confirmation
 */
async function sendBookingConfirmation(booking) {
  const memberNotification = {
    recipient: booking.member._id,
    recipientModel: 'Member',
    type: 'BOOKING_CONFIRMATION',
    title: 'Booking Confirmed',
    message: `Your session with ${booking.trainer.firstName} ${
      booking.trainer.lastName
    } on ${new Date(booking.date).toLocaleDateString()} at ${
      booking.startTime
    } is confirmed.`,
    priority: 'MEDIUM',
    relatedModel: 'Booking',
    relatedId: booking._id,
    actionUrl: `/bookings/${booking._id}`,
  };

  const trainerNotification = {
    recipient: booking.trainer._id,
    recipientModel: 'Trainer',
    type: 'BOOKING_CONFIRMATION',
    title: 'New Booking',
    message: `New session booked with ${booking.member.firstName} ${
      booking.member.lastName
    } on ${new Date(booking.date).toLocaleDateString()} at ${
      booking.startTime
    }.`,
    priority: 'MEDIUM',
    relatedModel: 'Booking',
    relatedId: booking._id,
    actionUrl: `/bookings/${booking._id}`,
  };

  return createBulkNotifications([memberNotification, trainerNotification]);
}

/**
 * Send PT package expiry notification
 */
async function sendPTPackageExpiryNotification(ptPackage) {
  const notification = {
    recipient: ptPackage.member._id,
    recipientModel: 'Member',
    type: 'PT_PACKAGE_EXPIRY',
    title: 'PT Package Expiring Soon',
    message: `Your ${
      ptPackage.packageName
    } expires on ${new Date(
      ptPackage.expiryDate
    ).toLocaleDateString()}. ${ptPackage.remainingSessions} sessions remaining.`,
    priority: 'HIGH',
    relatedModel: 'PTPackage',
    relatedId: ptPackage._id,
    actionUrl: `/pt-packages/${ptPackage._id}`,
  };

  return createNotification(notification);
}

/**
 * Send assessment due notification
 */
async function sendAssessmentDueNotification(member, nextAssessmentDate) {
  const notification = {
    recipient: member._id,
    recipientModel: 'Member',
    type: 'ASSESSMENT_DUE',
    title: 'Fitness Assessment Due',
    message: `Your next fitness assessment is scheduled for ${new Date(
      nextAssessmentDate
    ).toLocaleDateString()}. Please contact your trainer to schedule.`,
    priority: 'MEDIUM',
    relatedModel: 'Member',
    relatedId: member._id,
    actionUrl: `/assessments`,
  };

  return createNotification(notification);
}

module.exports = {
  createNotification,
  createBulkNotifications,
  getNotifications,
  getNotificationById,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getUnreadCount,
  sendMembershipExpiryNotifications,
  sendPaymentReminders,
  sendBookingConfirmation,
  sendPTPackageExpiryNotification,
  sendAssessmentDueNotification,
};
