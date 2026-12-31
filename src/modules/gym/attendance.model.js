const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: ['MEMBER', 'TRAINER', 'STAFF'],
      default: 'MEMBER',
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      default: Date.now,
    },
    checkInTime: {
      type: Date,
      required: [true, 'Check-in time is required'],
      default: Date.now,
    },
    checkOutTime: Date,
    duration: Number, // in minutes
    status: {
      type: String,
      enum: ['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT'],
      default: 'PRESENT',
    },
    sessionType: String,
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

attendanceSchema.pre('validate', function (next) {
  if (this.entityType === 'MEMBER' && !this.member) {
    return next(new Error('Member is required for member attendance'));
  }
  if (this.entityType === 'TRAINER' && !this.trainer) {
    return next(new Error('Trainer is required for trainer attendance'));
  }
  if (this.entityType === 'STAFF' && !this.staff) {
    return next(new Error('Staff is required for staff attendance'));
  }
  next();
});

// Calculate duration before save
attendanceSchema.pre('save', function (next) {
  if (this.checkOutTime && this.checkInTime) {
    const diff = this.checkOutTime - this.checkInTime;
    this.duration = Math.floor(diff / (1000 * 60)); // minutes
  }
  next();
});

attendanceSchema.index({ entityType: 1, date: -1 });
attendanceSchema.index({ member: 1, date: -1 });
attendanceSchema.index({ trainer: 1, date: -1 });
attendanceSchema.index({ staff: 1, date: -1 });
attendanceSchema.index({ date: -1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
