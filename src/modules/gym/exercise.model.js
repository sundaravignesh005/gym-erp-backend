const mongoose = require('mongoose');

const exerciseSchema = new mongoose.Schema(
  {
    exerciseCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Exercise name is required'],
      trim: true,
    },
    category: {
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
      required: [true, 'Category is required'],
    },
    targetMuscles: [
      {
        type: String,
        enum: [
          'CHEST',
          'BACK',
          'SHOULDERS',
          'BICEPS',
          'TRICEPS',
          'FOREARMS',
          'ABS',
          'OBLIQUES',
          'LOWER_BACK',
          'QUADS',
          'HAMSTRINGS',
          'GLUTES',
          'CALVES',
          'FULL_BODY',
          'CARDIO',
        ],
      },
    ],
    difficulty: {
      type: String,
      enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
      required: [true, 'Difficulty level is required'],
    },
    instructions: {
      type: String,
      required: [true, 'Instructions are required'],
    },
    videoUrl: String,
    imageUrl: String,
    requiredEquipment: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Equipment',
      },
    ],
    alternatives: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Exercise',
      },
    ],
    caloriesBurnedPerMin: {
      type: Number,
      min: [0, 'Calories cannot be negative'],
    },
    duration: {
      type: Number, // in seconds (for cardio/timed exercises)
      min: [0, 'Duration cannot be negative'],
    },
    sets: Number,
    reps: String, // e.g., "10-12" or "15"
    restPeriod: String, // e.g., "60 seconds"
    tips: [String],
    warnings: [String],
    benefits: [String],
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate exercise code
exerciseSchema.pre('save', async function (next) {
  if (!this.exerciseCode) {
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(4, '0');

    this.exerciseCode = `EX-${sequence}`;
  }
  next();
});

// Indexes
exerciseSchema.index({ exerciseCode: 1 });
exerciseSchema.index({ category: 1 });
exerciseSchema.index({ difficulty: 1 });
exerciseSchema.index({ targetMuscles: 1 });
exerciseSchema.index({ name: 'text' }); // Text search

module.exports = mongoose.model('Exercise', exerciseSchema);
