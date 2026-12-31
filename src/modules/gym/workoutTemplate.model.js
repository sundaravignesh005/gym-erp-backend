const mongoose = require('mongoose');

const workoutTemplateSchema = new mongoose.Schema(
  {
    templateCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Template name is required'],
      trim: true,
    },
    description: String,
    category: {
      type: String,
      enum: [
        'STRENGTH',
        'CARDIO',
        'FLEXIBILITY',
        'FUNCTIONAL',
        'HIIT',
        'CROSSFIT',
        'BODYBUILDING',
        'POWERLIFTING',
        'WEIGHT_LOSS',
        'MUSCLE_GAIN',
        'ENDURANCE',
        'GENERAL_FITNESS',
      ],
      required: [true, 'Category is required'],
    },
    difficulty: {
      type: String,
      enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
      required: [true, 'Difficulty level is required'],
    },
    targetMuscleGroups: [
      {
        type: String,
        enum: [
          'CHEST',
          'BACK',
          'SHOULDERS',
          'BICEPS',
          'TRICEPS',
          'LEGS',
          'CORE',
          'FULL_BODY',
          'CARDIO',
        ],
      },
    ],
    estimatedDuration: {
      type: Number, // in minutes
      required: [true, 'Estimated duration is required'],
    },
    exercises: [
      {
        exercise: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Exercise',
          required: true,
        },
        order: {
          type: Number,
          required: true,
        },
        sets: Number,
        reps: String, // e.g., "10-12" or "15"
        duration: String, // e.g., "30 seconds" for plank
        rest: String, // e.g., "60 seconds"
        targetWeight: String, // e.g., "50% of max" or "moderate"
        notes: String,
        isWarmup: {
          type: Boolean,
          default: false,
        },
        isCooldown: {
          type: Boolean,
          default: false,
        },
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
      required: [true, 'Creator is required'],
    },
    isPublic: {
      type: Boolean,
      default: false, // Private templates vs shared/public
    },
    usageCount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
    },
    tags: [String],
  },
  {
    timestamps: true,
  }
);

// Auto-generate template code
workoutTemplateSchema.pre('save', async function (next) {
  if (!this.templateCode) {
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(4, '0');

    this.templateCode = `WT-${sequence}`;
  }
  next();
});

// Indexes
workoutTemplateSchema.index({ templateCode: 1 });
workoutTemplateSchema.index({ category: 1 });
workoutTemplateSchema.index({ difficulty: 1 });
workoutTemplateSchema.index({ createdBy: 1 });
workoutTemplateSchema.index({ status: 1 });
workoutTemplateSchema.index({ name: 'text', description: 'text' }); // Text search

// Auto-populate exercises when querying
workoutTemplateSchema.pre(/^find/, function (next) {
  this.populate({
    path: 'exercises.exercise',
    select: 'name category difficulty targetMuscles videoUrl imageUrl requiredEquipment',
  }).populate('createdBy', 'firstName lastName trainerCode');
  next();
});

module.exports = mongoose.model('WorkoutTemplate', workoutTemplateSchema);
