const mongoose = require('mongoose');

const leaveRequestSchema = new mongoose.Schema(
  {
    leaveCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    employeeType: {
      type: String,
      enum: ['STAFF', 'TRAINER'],
      required: true,
    },
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
    leaveType: {
      type: String,
      enum: ['CASUAL', 'SICK', 'ANNUAL', 'UNPAID'],
      default: 'CASUAL',
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    days: {
      type: Number,
      min: 1,
    },
    reason: {
      type: String,
      required: [true, 'Reason is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: Date,
    reviewNotes: String,
  },
  {
    timestamps: true,
  }
);

leaveRequestSchema.pre('save', async function (next) {
  if (!this.leaveCode) {
    const yy = new Date().getFullYear().toString().slice(-2);
    const count = await this.constructor.countDocuments();
    this.leaveCode = `LV-${yy}-${String(count + 1).padStart(4, '0')}`;
  }
  if (this.startDate && this.endDate && !this.days) {
    const ms = new Date(this.endDate).setHours(0, 0, 0, 0) - new Date(this.startDate).setHours(0, 0, 0, 0);
    this.days = Math.max(1, Math.floor(ms / (1000 * 60 * 60 * 24)) + 1);
  }
  next();
});

leaveRequestSchema.index({ staff: 1, status: 1 });
leaveRequestSchema.index({ trainer: 1, status: 1 });
leaveRequestSchema.index({ status: 1, startDate: -1 });

module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);
