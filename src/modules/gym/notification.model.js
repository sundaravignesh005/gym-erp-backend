const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Recipient is required'],
      refPath: 'recipientModel',
    },
    recipientModel: {
      type: String,
      required: [true, 'Recipient model is required'],
      enum: ['Member', 'Trainer', 'Staff', 'User'],
    },
    type: {
      type: String,
      enum: [
        'MEMBERSHIP_EXPIRY',
        'PAYMENT_REMINDER',
        'BOOKING_CONFIRMATION',
        'BOOKING_CANCELLATION',
        'WORKOUT_REMINDER',
        'ASSESSMENT_DUE',
        'TRAINER_ASSIGNMENT',
        'PT_SESSION_REMINDER',
        'PT_PACKAGE_EXPIRY',
        'LEAVE_REQUEST',
        'SALARY_CREDITED',
        'CRM_FOLLOWUP',
        'ANNOUNCEMENT',
        'SYSTEM',
      ],
      required: [true, 'Notification type is required'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      default: 'MEDIUM',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    readAt: Date,
    relatedModel: String,
    relatedId: mongoose.Schema.Types.ObjectId,
    actionUrl: String,
  },
  {
    timestamps: true,
  }
);

// Mark as read method
notificationSchema.methods.markAsRead = function () {
  this.isRead = true;
  this.readAt = new Date();
  return this.save();
};

// Indexes
notificationSchema.index({ recipient: 1, recipientModel: 1, isRead: 1, sentAt: -1 });
notificationSchema.index({ type: 1 });
notificationSchema.index({ sentAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
