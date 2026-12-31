const WhatsAppNotification = require('./whatsappNotification.model');
const Member = require('./member.model');
const GymSettings = require('./gymSettings.model');
const ApiError = require('../../utils/ApiError');
const {
  normalizeIndianMobileNumber,
  isValidIndianMobileNumber,
} = require('./mobileNumber');

/**
 * Get the effective WhatsApp number for a member
 */
function getWhatsAppNumber(member, notificationType = 'notification') {
  const memberLabel = member.memberCode || member._id;

  if (!member.whatsappConsent) {
    console.info(`[WhatsApp] Skipping ${notificationType} for member ${memberLabel}: consent is disabled`);
    return null;
  }

  const mobile = member.whatsappNumber || member.phone;
  if (!mobile) {
    console.warn(`[WhatsApp] Skipping ${notificationType} for member ${memberLabel}: no WhatsApp or phone number is set`);
    return null;
  }

  const normalizedMobile = normalizeIndianMobileNumber(mobile);
  if (!normalizedMobile) {
    console.warn(`[WhatsApp] Skipping ${notificationType} for member ${memberLabel}: invalid Indian mobile number`);
    return null;
  }

  return normalizedMobile;
}

/**
 * Validate mobile number format
 */
function validateMobileNumber(mobile) {
  return isValidIndianMobileNumber(mobile);
}

/**
 * Replace placeholders in message template
 */
function replacePlaceholders(template, data) {
  let message = template;
  
  Object.keys(data).forEach(key => {
    const placeholder = `[${key}]`;
    message = message.replace(new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), data[key] || '');
  });
  
  return message;
}

/**
 * Get gym settings
 */
async function getGymSettings() {
  let settings = await GymSettings.findOne({ key: 'DEFAULT' });
  
  if (!settings) {
    settings = {
      gymName: 'SmartERP Fitness & Gym',
      phone: '+91 8015440059',
    };
  }
  
  return settings;
}

/**
 * Create a WhatsApp notification record
 */
async function createNotification(data) {
  const notification = new WhatsAppNotification(data);
  await notification.save();
  return notification.populate('member');
}

/**
 * Send Welcome Message
 */
async function sendWelcomeMessage(memberId) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'welcome message');
  
  if (!whatsappNumber) return null;
  
  const settings = await getGymSettings();
  
  const template = `Welcome to [Gym Name], [Member Name]! 🎉

We're excited to have you as part of our fitness family. Your member code is [Member Code].

Get ready to transform your health and achieve your fitness goals with us!

For any assistance, contact us at [Phone].

Let's get started! 💪`;

  const message = replacePlaceholders(template, {
    'Gym Name': settings.gymName,
    'Member Name': `${member.firstName} ${member.lastName}`,
    'Member Code': member.memberCode,
    'Phone': settings.phone,
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'WELCOME_MESSAGE',
    message,
    status: 'DEMO_SENT',
    metadata: {
      gymName: settings.gymName,
    },
  });

  return notification;
}

/**
 * Send Payment Pending Message
 */
async function sendPaymentPendingMessage(memberId, amount, dueDate) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'payment pending message');
  
  if (!whatsappNumber) return null;
  
  const settings = await getGymSettings();
  
  const template = `Hi [Member Name],

Your gym membership payment of ₹[Amount] is pending. ${dueDate ? `Payment due date: ${new Date(dueDate).toLocaleDateString('en-IN')}` : ''}

Please complete your payment at the earliest to continue enjoying our services.

Thank you,
[Gym Name]`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Amount': amount.toLocaleString('en-IN'),
    'Gym Name': settings.gymName,
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'PAYMENT_PENDING',
    message,
    status: 'DEMO_SENT',
    metadata: {
      amount,
      gymName: settings.gymName,
    },
  });

  return notification;
}

/**
 * Send Payment Success Message
 */
async function sendPaymentSuccessMessage(memberId, paymentId, amount) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'payment success message');
  
  if (!whatsappNumber) return null;
  
  const settings = await getGymSettings();
  
  const template = `Hi [Member Name],

Your payment of ₹[Amount] has been received successfully. ✅

Payment ID: [Payment ID]
Date: [Date]

Thank you for your payment!

[Gym Name]
[Phone]`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Amount': amount.toLocaleString('en-IN'),
    'Payment ID': paymentId,
    'Date': new Date().toLocaleDateString('en-IN'),
    'Gym Name': settings.gymName,
    'Phone': settings.phone,
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'PAYMENT_SUCCESS',
    message,
    status: 'DEMO_SENT',
    relatedModel: 'Payment',
    relatedId: paymentId,
    metadata: {
      amount,
      paymentId,
      gymName: settings.gymName,
    },
  });

  return notification;
}

/**
 * Send Attendance Marked Message
 */
async function sendAttendanceMessage(memberId, attendanceDate) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'attendance message');
  
  if (!whatsappNumber) return null;
  
  const template = `Hi [Member Name],

Your attendance has been successfully marked for today! ✅

Date: [Date]
Time: [Time]

Have a great workout! 💪`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Date': attendanceDate ? new Date(attendanceDate).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN'),
    'Time': new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'ATTENDANCE_MARKED',
    message,
    status: 'DEMO_SENT',
  });

  return notification;
}

/**
 * Send Birthday Wishes
 */
async function sendBirthdayMessage(memberId) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'birthday message');
  
  if (!whatsappNumber) return null;
  
  const settings = await getGymSettings();
  
  const template = `🎉 Happy Birthday, [Member Name]! 🎂

Wishing you a wonderful year ahead filled with health, happiness, and fitness goals achieved!

May your special day be as amazing as you are! 🎈

Warm wishes from the entire team at [Gym Name] 💪`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Gym Name': settings.gymName,
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'BIRTHDAY_WISH',
    message,
    status: 'DEMO_SENT',
    metadata: {
      gymName: settings.gymName,
    },
  });

  return notification;
}

/**
 * Send Trainer Assignment Message
 */
async function sendTrainerAssignmentMessage(memberId, trainerName) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'trainer assignment message');
  
  if (!whatsappNumber) return null;
  
  const settings = await getGymSettings();
  
  const template = `Hi [Member Name],

Great news! [Trainer Name] has been assigned as your personal trainer. 🏋️

Your trainer will guide you through personalized workout plans and help you achieve your fitness goals.

Looking forward to your fitness journey!

[Gym Name]`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Trainer Name': trainerName,
    'Gym Name': settings.gymName,
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'TRAINER_ASSIGNED',
    message,
    status: 'DEMO_SENT',
    metadata: {
      trainerName,
      gymName: settings.gymName,
    },
  });

  return notification;
}

/**
 * Send Workout Plan Updated Message
 */
async function sendWorkoutUpdateMessage(memberId, planName) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'workout plan update');
  
  if (!whatsappNumber) return null;
  
  const template = `Hi [Member Name],

Your workout plan has been updated! 📋

New Plan: [Plan Name]

Check the app for details and start your new routine today!

Stay strong! 💪`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Plan Name': planName || 'Your Custom Plan',
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'WORKOUT_PLAN_UPDATED',
    message,
    status: 'DEMO_SENT',
    metadata: {
      planName,
    },
  });

  return notification;
}

/**
 * Send Membership Renewal Confirmation
 */
async function sendMembershipRenewalMessage(memberId, membershipNumber, expiryDate, amount) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'membership renewal message');
  
  if (!whatsappNumber) return null;
  
  const settings = await getGymSettings();
  
  const template = `Hi [Member Name],

Your membership has been successfully renewed! ✅

Membership: [Membership Number]
Valid Until: [Expiry Date]
Amount Paid: ₹[Amount]

Thank you for continuing your fitness journey with us!

[Gym Name]`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Membership Number': membershipNumber,
    'Expiry Date': new Date(expiryDate).toLocaleDateString('en-IN'),
    'Amount': amount.toLocaleString('en-IN'),
    'Gym Name': settings.gymName,
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'MEMBERSHIP_RENEWAL',
    message,
    status: 'DEMO_SENT',
    metadata: {
      membershipNumber,
      expiryDate,
      amount,
      gymName: settings.gymName,
    },
  });

  return notification;
}

/**
 * Send Membership Expiry Reminder
 */
async function sendMembershipExpiryMessage(memberId, membershipNumber, expiryDate, daysRemaining) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'membership expiry reminder');
  
  if (!whatsappNumber) return null;
  
  const settings = await getGymSettings();
  
  const template = `Hi [Member Name],

⚠️ Your gym membership is expiring soon!

Membership: [Membership Number]
Expiry Date: [Expiry Date]
Days Remaining: [Days Remaining]

Please renew your membership to continue enjoying our services without interruption.

[Gym Name]
[Phone]`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Membership Number': membershipNumber,
    'Expiry Date': new Date(expiryDate).toLocaleDateString('en-IN'),
    'Days Remaining': daysRemaining,
    'Gym Name': settings.gymName,
    'Phone': settings.phone,
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'MEMBERSHIP_EXPIRY_REMINDER',
    message,
    status: 'DEMO_SENT',
    metadata: {
      membershipNumber,
      expiryDate,
      gymName: settings.gymName,
    },
  });

  return notification;
}

/**
 * Send Membership Expired Message
 */
async function sendMembershipExpiredMessage(memberId, membershipNumber) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }
  
  const whatsappNumber = getWhatsAppNumber(member, 'membership expired message');
  
  if (!whatsappNumber) return null;
  
  const settings = await getGymSettings();
  
  const template = `Hi [Member Name],

Your gym membership ([Membership Number]) has expired.

Please visit us or contact us at [Phone] to renew your membership and continue your fitness journey.

We look forward to seeing you back at the gym!

[Gym Name]`;

  const message = replacePlaceholders(template, {
    'Member Name': member.firstName,
    'Membership Number': membershipNumber,
    'Phone': settings.phone,
    'Gym Name': settings.gymName,
  });

  const notification = await createNotification({
    member: member._id,
    recipientName: `${member.firstName} ${member.lastName}`,
    recipientMobile: whatsappNumber,
    type: 'MEMBERSHIP_EXPIRED',
    message,
    status: 'DEMO_SENT',
    metadata: {
      membershipNumber,
      gymName: settings.gymName,
    },
  });

  return notification;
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
    member,
    type,
    status,
    search,
    startDate,
    endDate,
  } = options;

  const query = { ...filters };

  if (member) query.member = member;
  if (type) query.type = type;
  if (status) query.status = status;
  
  if (search) {
    query.$or = [
      { recipientName: { $regex: search, $options: 'i' } },
      { recipientMobile: { $regex: search, $options: 'i' } },
      { notificationNumber: { $regex: search, $options: 'i' } },
    ];
  }
  
  if (startDate || endDate) {
    query.sentAt = {};
    if (startDate) query.sentAt.$gte = new Date(startDate);
    if (endDate) query.sentAt.$lte = new Date(endDate);
  }

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const notifications = await WhatsAppNotification.find(query)
    .populate('member', 'firstName lastName memberCode email phone')
    .sort(sort)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await WhatsAppNotification.countDocuments(query);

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
 * Get notification statistics
 */
async function getNotificationStats(filters = {}) {
  const total = await WhatsAppNotification.countDocuments(filters);
  const demoSent = await WhatsAppNotification.countDocuments({ ...filters, status: 'DEMO_SENT' });
  const pending = await WhatsAppNotification.countDocuments({ ...filters, status: 'PENDING' });
  const failed = await WhatsAppNotification.countDocuments({ ...filters, status: 'FAILED' });
  
  // Get type breakdown
  const typeBreakdown = await WhatsAppNotification.aggregate([
    { $match: filters },
    { $group: { _id: '$type', count: { $sum: 1 } } },
  ]);
  
  return {
    total,
    demoSent,
    pending,
    failed,
    typeBreakdown,
  };
}

/**
 * Get notification by ID
 */
async function getNotificationById(notificationId) {
  const notification = await WhatsAppNotification.findById(notificationId).populate('member');
  
  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }
  
  return notification;
}

/**
 * Process birthday notifications (cron job function)
 */
async function processBirthdayNotifications() {
  const today = new Date();
  const todayMonth = today.getMonth() + 1;
  const todayDate = today.getDate();
  
  // Find members with birthday today who have WhatsApp consent
  const members = await Member.find({
    whatsappConsent: true,
    $expr: {
      $and: [
        { $eq: [{ $month: '$dateOfBirth' }, todayMonth] },
        { $eq: [{ $dayOfMonth: '$dateOfBirth' }, todayDate] },
      ],
    },
  });
  
  const results = [];
  
  for (const member of members) {
    try {
      const notification = await sendBirthdayMessage(member._id);
      if (notification) {
        results.push({ member: member._id, success: true });
      }
    } catch (error) {
      console.error(`Failed to send birthday message to ${member.memberCode}:`, error.message);
      results.push({ member: member._id, success: false, error: error.message });
    }
  }
  
  return results;
}

module.exports = {
  sendWelcomeMessage,
  sendPaymentPendingMessage,
  sendPaymentSuccessMessage,
  sendAttendanceMessage,
  sendBirthdayMessage,
  sendTrainerAssignmentMessage,
  sendWorkoutUpdateMessage,
  sendMembershipRenewalMessage,
  sendMembershipExpiryMessage,
  sendMembershipExpiredMessage,
  getNotifications,
  getNotificationStats,
  getNotificationById,
  processBirthdayNotifications,
  getWhatsAppNumber,
  validateMobileNumber,
};
