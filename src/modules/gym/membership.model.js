const mongoose = require('mongoose');

const membershipSchema = new mongoose.Schema(
  {
    membershipNumber: {
      type: String,
      unique: true,
      uppercase: true,
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MembershipPlan',
      required: [true, 'Membership plan is required'],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
      default: Date.now,
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRED', 'PENDING', 'FROZEN', 'CANCELLED'],
      default: 'ACTIVE',
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
    },
    registrationFee: {
      type: Number,
      default: 0,
    },
    discount: {
      type: Number,
      default: 0,
    },
    taxRate: {
      type: Number,
      default: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    branch: {
      type: String,
      default: 'Main Branch',
    },
    freezeHistory: [
      {
        frozenAt: Date,
        unfrozenAt: Date,
        reason: String,
      },
    ],
    isPaid: {
      type: Boolean,
      default: false,
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    balanceAmount: {
      type: Number,
      default: 0,
    },
    paymentDate: Date,
    renewalCount: {
      type: Number,
      default: 0,
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

// Auto-generate membership number
membershipSchema.pre('save', async function (next) {
  if (!this.membershipNumber) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(4, '0');
    
    this.membershipNumber = `MS-${year}${month}-${sequence}`;
  }
  next();
});

// Virtual for days remaining
membershipSchema.virtual('daysRemaining').get(function () {
  const today = new Date();
  const end = new Date(this.endDate);
  const diff = Math.ceil((end - today) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
});

// Virtual for is expired
membershipSchema.virtual('isExpired').get(function () {
  return new Date() > new Date(this.endDate);
});

membershipSchema.index({ membershipNumber: 1 });
membershipSchema.index({ member: 1 });
membershipSchema.index({ status: 1 });
membershipSchema.index({ endDate: 1 });
membershipSchema.index({ startDate: -1 });

membershipSchema.set('toJSON', { virtuals: true });
membershipSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Membership', membershipSchema);
