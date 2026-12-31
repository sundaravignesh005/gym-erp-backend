const mongoose = require('mongoose');

const trainerSchema = new mongoose.Schema(
  {
    trainerCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone is required'],
    },
    address: {
      street: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: 'India' },
    },
    qualification: String,
    specialization: [String],
    certifications: [String],
    experience: Number, // in years
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    salary: Number,
    basicSalary: {
      type: Number,
      default: 0,
      min: 0,
    },
    allowances: {
      type: Number,
      default: 0,
      min: 0,
    },
    profilePhoto: String,
    branch: {
      type: String,
      default: 'Main Branch',
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    availability: {
      monday: { available: Boolean, slots: [String] },
      tuesday: { available: Boolean, slots: [String] },
      wednesday: { available: Boolean, slots: [String] },
      thursday: { available: Boolean, slots: [String] },
      friday: { available: Boolean, slots: [String] },
      saturday: { available: Boolean, slots: [String] },
      sunday: { available: Boolean, slots: [String] },
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'ON_LEAVE'],
      default: 'ACTIVE',
    },
    // Smart Matching Fields
    skillCategories: [
      {
        type: String,
        enum: [
          'WEIGHT_LOSS',
          'MUSCLE_GAIN',
          'STRENGTH_TRAINING',
          'ENDURANCE_TRAINING',
          'FLEXIBILITY_TRAINING',
          'SPORTS_SPECIFIC',
          'REHABILITATION',
          'FUNCTIONAL_TRAINING',
          'CROSSFIT',
          'YOGA',
          'PILATES',
          'BODYBUILDING',
          'CARDIO_SPECIALIST',
          'NUTRITION_GUIDANCE',
        ],
      },
    ],
    expertiseLevel: {
      beginners: { type: Boolean, default: true },
      intermediate: { type: Boolean, default: true },
      advanced: { type: Boolean, default: false },
    },
    preferredTrainingStyle: [
      {
        type: String,
        enum: [
          'ONE_ON_ONE',
          'GROUP',
          'CIRCUIT',
          'FUNCTIONAL',
          'BODYBUILDING',
          'CROSSFIT',
          'YOGA',
          'PILATES',
          'CARDIO_FOCUS',
          'STRENGTH_FOCUS',
        ],
      },
    ],
    maxMemberCapacity: {
      type: Number,
      default: 20,
      min: [1, 'Capacity must be at least 1'],
      max: [100, 'Capacity cannot exceed 100'],
    },
    trainingCategories: [
      {
        type: String,
        enum: [
          'CARDIO',
          'STRENGTH',
          'FLEXIBILITY',
          'BALANCE',
          'FUNCTIONAL',
          'PLYOMETRIC',
          'CORE',
          'STRETCHING',
          'YOGA',
          'PILATES',
          'CROSSFIT',
        ],
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Auto-generate trainer code
trainerSchema.pre('save', async function (next) {
  if (!this.trainerCode) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(3, '0');
    
    this.trainerCode = `TR-${year}-${sequence}`;
  }
  next();
});

trainerSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for current assigned member count
trainerSchema.virtual('currentMemberCount', {
  ref: 'Member',
  localField: '_id',
  foreignField: 'assignedTrainer',
  count: true,
});

trainerSchema.index({ trainerCode: 1 });
trainerSchema.index({ status: 1 });

trainerSchema.set('toJSON', { virtuals: true });
trainerSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Trainer', trainerSchema);
