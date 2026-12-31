const mongoose = require('mongoose');
const {
  normalizeIndianMobileNumber,
  isValidIndianMobileNumber,
} = require('./mobileNumber');

const whatsappNotificationSchema = new mongoose.Schema(
  {
    notificationNumber: {
      type: String,
      unique: true,
      uppercase: true,
      required: [true, 'Notification number is required'],
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    recipientName: {
      type: String,
      required: true,
    },
    recipientMobile: {
      type: String,
      required: [true, 'Recipient mobile is required'],
      trim: true,
      set: (value) =>
        normalizeIndianMobileNumber(value) ||
        (typeof value === 'string' ? value.trim() : value),
      validate: {
        validator: isValidIndianMobileNumber,
        message: 'Recipient mobile must be a valid Indian mobile number',
      },
    },
    type: {
      type: String,
      enum: [
        'PAYMENT_PENDING',
        'PAYMENT_SUCCESS',
        'ATTENDANCE_MARKED',
        'BIRTHDAY_WISH',
        'TRAINER_ASSIGNED',
        'WORKOUT_PLAN_UPDATED',
        'MEMBERSHIP_RENEWAL',
        'MEMBERSHIP_EXPIRY_REMINDER',
        'MEMBERSHIP_EXPIRED',
        'WELCOME_MESSAGE',
      ],
      required: [true, 'Notification type is required'],
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
    },
    status: {
      type: String,
      enum: ['DEMO_SENT', 'PENDING', 'FAILED'],
      default: 'DEMO_SENT',
      // DEMO_SENT means a demo record was created; no WhatsApp delivery is implied.
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    failureReason: String,
    // Related entity tracking
    relatedModel: String,
    relatedId: mongoose.Schema.Types.ObjectId,
    // Metadata
    metadata: {
      amount: Number,
      paymentId: String,
      trainerName: String,
      expiryDate: Date,
      planName: String,
      gymName: String,
      membershipNumber: String,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate notification number
whatsappNotificationSchema.pre('validate', async function () {
  if (!this.notificationNumber) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(5, '0');
    
    this.notificationNumber = `WA-${year}${month}-${sequence}`;
  }
});

// Indexes
whatsappNotificationSchema.index({ member: 1, sentAt: -1 });
whatsappNotificationSchema.index({ type: 1 });
whatsappNotificationSchema.index({ status: 1 });
whatsappNotificationSchema.index({ sentAt: -1 });
whatsappNotificationSchema.index({ recipientMobile: 1 });

module.exports = mongoose.model('WhatsAppNotification', whatsappNotificationSchema);
