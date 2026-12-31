const mongoose = require('mongoose');

const membershipPlanSchema = new mongoose.Schema(
  {
    planCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
    },
    planName: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
    },
    duration: {
      value: {
        type: Number,
        required: [true, 'Duration value is required'],
      },
      unit: {
        type: String,
        enum: ['DAYS', 'MONTHS', 'YEARS'],
        required: [true, 'Duration unit is required'],
        default: 'MONTHS',
      },
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    registrationFee: {
      type: Number,
      default: 0,
      min: [0, 'Registration fee cannot be negative'],
    },
    discountEligible: {
      type: Boolean,
      default: true,
    },
    description: String,
    benefits: [String],
    includes: {
      gymAccess: { type: Boolean, default: true },
      personalTrainer: { type: Boolean, default: false },
      groupClasses: { type: Boolean, default: false },
      lockerFacility: { type: Boolean, default: false },
      dietPlan: { type: Boolean, default: false },
      steamBath: { type: Boolean, default: false },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Virtual for total amount
membershipPlanSchema.virtual('totalAmount').get(function () {
  return this.price + this.registrationFee;
});

// Virtual for duration in days
membershipPlanSchema.virtual('durationInDays').get(function () {
  if (this.duration.unit === 'DAYS') return this.duration.value;
  if (this.duration.unit === 'MONTHS') return this.duration.value * 30;
  if (this.duration.unit === 'YEARS') return this.duration.value * 365;
  return 0;
});

membershipPlanSchema.index({ planCode: 1 });
membershipPlanSchema.index({ isActive: 1 });

// Auto-generate planCode before saving
membershipPlanSchema.pre('save', async function (next) {
  if (!this.planCode) {
    const count = await this.constructor.countDocuments();
    this.planCode = `PLAN-${String(count + 1).padStart(4, '0')}`;
  }
  next();
});

membershipPlanSchema.set('toJSON', { virtuals: true });
membershipPlanSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('MembershipPlan', membershipPlanSchema);
