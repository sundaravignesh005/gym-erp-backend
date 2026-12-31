const mongoose = require('mongoose');
const {
  normalizeIndianMobileNumber,
  isValidIndianMobileNumber,
} = require('./mobileNumber');

const memberSchema = new mongoose.Schema(
  {
    memberCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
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
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      set: (value) =>
        normalizeIndianMobileNumber(value) ||
        (typeof value === 'string' ? value.trim() : value),
      validate: {
        validator: isValidIndianMobileNumber,
        message: 'Phone number must be a valid Indian mobile number',
      },
    },
    whatsappNumber: {
      type: String,
      trim: true,
      set: (value) =>
        normalizeIndianMobileNumber(value) ||
        (typeof value === 'string' ? value.trim() : value),
      validate: {
        validator: (value) => !value || isValidIndianMobileNumber(value),
        message: 'WhatsApp number must be a valid Indian mobile number',
      },
    },
    whatsappConsent: {
      type: Boolean,
      default: false,
    },
    dateOfBirth: {
      type: Date,
    },
    gender: {
      type: String,
      enum: ['MALE', 'FEMALE', 'OTHER'],
    },
    address: {
      street: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: 'India' },
    },
    emergencyContact: {
      name: String,
      phone: String,
      relationship: String,
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required'],
      default: Date.now,
    },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
    },
    medicalConditions: String,
    profilePhoto: String,
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
    },
    notes: String,
    assignedTrainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    convertedFromLead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CrmLead',
    },
    branch: {
      type: String,
      default: 'Main Branch',
      trim: true,
    },
    // Fitness Profile for Smart Trainer Matching
    fitnessProfile: {
      fitnessGoals: [
        {
          type: String,
          enum: [
            'WEIGHT_LOSS',
            'MUSCLE_GAIN',
            'ENDURANCE',
            'FLEXIBILITY',
            'GENERAL_FITNESS',
            'STRENGTH',
            'SPORTS_SPECIFIC',
            'REHABILITATION',
            'WEIGHT_MAINTENANCE',
          ],
        },
      ],
      fitnessLevel: {
        type: String,
        enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
      },
      trainingPreferences: [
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
      workoutTypePreference: [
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
      availability: {
        monday: [
          {
            type: String,
            enum: ['MORNING', 'AFTERNOON', 'EVENING'],
          },
        ],
        tuesday: [
          {
            type: String,
            enum: ['MORNING', 'AFTERNOON', 'EVENING'],
          },
        ],
        wednesday: [
          {
            type: String,
            enum: ['MORNING', 'AFTERNOON', 'EVENING'],
          },
        ],
        thursday: [
          {
            type: String,
            enum: ['MORNING', 'AFTERNOON', 'EVENING'],
          },
        ],
        friday: [
          {
            type: String,
            enum: ['MORNING', 'AFTERNOON', 'EVENING'],
          },
        ],
        saturday: [
          {
            type: String,
            enum: ['MORNING', 'AFTERNOON', 'EVENING'],
          },
        ],
        sunday: [
          {
            type: String,
            enum: ['MORNING', 'AFTERNOON', 'EVENING'],
          },
        ],
      },
      exerciseRestrictions: String,
      preferredTrainingStyle: [String],
    },
    // Health & Fitness Assessment Data
    healthMetrics: {
      heightCm: Number,
      weightKg: Number,
      bmi: Number, // Calculated field
      bodyFatPercentage: Number,
      muscleMassKg: Number,
      lastAssessmentDate: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate member code
memberSchema.pre('save', async function (next) {
  if (!this.memberCode) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(4, '0');
    
    this.memberCode = `MEM-${year}${month}-${sequence}`;
  }

  // Calculate BMI if height and weight are present
  if (this.healthMetrics?.heightCm && this.healthMetrics?.weightKg) {
    const heightM = this.healthMetrics.heightCm / 100;
    this.healthMetrics.bmi = parseFloat(
      (this.healthMetrics.weightKg / (heightM * heightM)).toFixed(2)
    );
  }

  next();
});

// Virtual for full name
memberSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Indexes
memberSchema.index({ memberCode: 1 });
memberSchema.index({ email: 1 });
memberSchema.index({ phone: 1 });
memberSchema.index({ status: 1 });
memberSchema.index({ joiningDate: -1 });

memberSchema.set('toJSON', { virtuals: true });
memberSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Member', memberSchema);
