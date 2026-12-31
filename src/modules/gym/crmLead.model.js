const mongoose = require('mongoose');

const crmLeadSchema = new mongoose.Schema(
  {
    leadCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: [true, 'Lead name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    interestedPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MembershipPlan',
    },
    source: {
      type: String,
      enum: ['WALK_IN', 'WEBSITE', 'INSTAGRAM', 'FACEBOOK', 'REFERRAL', 'GOOGLE_ADS', 'PHONE_CALL', 'OTHER'],
      default: 'WALK_IN',
    },
    stage: {
      type: String,
      enum: ['NEW_LEAD', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'TRIAL_SCHEDULED', 'CONVERTED', 'LOST'],
      default: 'NEW_LEAD',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
    },
    followUpDate: Date,
    trialDate: Date,
    notes: String,
    communicationHistory: [
      {
        date: { type: Date, default: Date.now },
        channel: {
          type: String,
          enum: ['CALL', 'WHATSAPP', 'EMAIL', 'WALK_IN', 'SMS', 'NOTE'],
          default: 'CALL',
        },
        summary: { type: String, required: true },
        loggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        loggedByName: String,
      },
    ],
    convertedMember: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
    },
    convertedAt: Date,
    lostReason: String,
    branch: {
      type: String,
      default: 'Main Branch',
    },
  },
  {
    timestamps: true,
  }
);

crmLeadSchema.pre('save', async function (next) {
  if (!this.leadCode) {
    const date = new Date();
    const yy = date.getFullYear().toString().slice(-2);
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const count = await this.constructor.countDocuments();
    this.leadCode = `LEAD-${yy}${mm}-${String(count + 1).padStart(4, '0')}`;
  }
  next();
});

crmLeadSchema.index({ stage: 1, followUpDate: 1 });
crmLeadSchema.index({ assignedTo: 1 });
crmLeadSchema.index({ phone: 1 });
crmLeadSchema.index({ email: 1 });

module.exports = mongoose.model('CrmLead', crmLeadSchema);
