const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
      required: [true, 'Trainer is required'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
    },
    startTime: {
      type: String,
      required: [true, 'Start time is required'],
    },
    endTime: {
      type: String,
      required: [true, 'End time is required'],
    },
    duration: Number, // in minutes
    type: {
      type: String,
      enum: ['PT_SESSION', 'CONSULTATION', 'ASSESSMENT'],
      default: 'PT_SESSION',
    },
    status: {
      type: String,
      enum: ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
      default: 'PENDING',
    },
    cancelledBy: {
      type: String,
      enum: ['MEMBER', 'TRAINER', 'ADMIN'],
    },
    cancellationReason: String,
    rescheduleCount: {
      type: Number,
      default: 0,
    },
    ptPackage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PTPackage',
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

// Auto-generate booking code
bookingSchema.pre('save', async function (next) {
  if (!this.bookingCode) {
    const date = new Date(this.date);
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    const count = await this.constructor.countDocuments({
      date: {
        $gte: new Date(date.setHours(0, 0, 0, 0)),
        $lt: new Date(date.setHours(23, 59, 59, 999)),
      },
    });

    const sequence = (count + 1).toString().padStart(3, '0');
    this.bookingCode = `BK-${year}${month}${day}-${sequence}`;
  }

  // Calculate duration if not provided
  if (!this.duration && this.startTime && this.endTime) {
    const [startHour, startMin] = this.startTime.split(':').map(Number);
    const [endHour, endMin] = this.endTime.split(':').map(Number);
    this.duration = (endHour * 60 + endMin) - (startHour * 60 + startMin);
  }

  next();
});

// Indexes
bookingSchema.index({ bookingCode: 1 });
bookingSchema.index({ member: 1, date: -1 });
bookingSchema.index({ trainer: 1, date: -1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ date: 1, startTime: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
