const mongoose = require('mongoose');

const ptPackageSchema = new mongoose.Schema(
  {
    packageCode: {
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
    packageName: {
      type: String,
      required: [true, 'Package name is required'],
    },
    totalSessions: {
      type: Number,
      required: [true, 'Total sessions is required'],
      min: [1, 'Total sessions must be at least 1'],
    },
    completedSessions: {
      type: Number,
      default: 0,
      min: 0,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      required: [true, 'Expiry date is required'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    pricePerSession: Number,
    totalAmount: Number,
    paidAmount: Number,
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRED', 'EXHAUSTED', 'CANCELLED'],
      default: 'ACTIVE',
    },
    sessions: [
      {
        sessionDate: Date,
        booking: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Booking',
        },
        status: {
          type: String,
          enum: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
        },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Virtual for remaining sessions
ptPackageSchema.virtual('remainingSessions').get(function () {
  return this.totalSessions - this.completedSessions;
});

// Auto-generate package code
ptPackageSchema.pre('save', async function (next) {
  if (!this.packageCode) {
    const date = new Date(this.startDate);
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(3, '0');

    this.packageCode = `PTP-${year}${month}${day}-${sequence}`;
  }

  // Auto-check if exhausted
  if (this.completedSessions >= this.totalSessions && this.status === 'ACTIVE') {
    this.status = 'EXHAUSTED';
  }

  // Auto-check if expired
  if (new Date() > this.expiryDate && this.status === 'ACTIVE') {
    this.status = 'EXPIRED';
  }

  next();
});

// Indexes
ptPackageSchema.index({ packageCode: 1 });
ptPackageSchema.index({ member: 1, status: 1 });
ptPackageSchema.index({ trainer: 1, status: 1 });
ptPackageSchema.index({ expiryDate: 1 });

ptPackageSchema.set('toJSON', { virtuals: true });
ptPackageSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('PTPackage', ptPackageSchema);
