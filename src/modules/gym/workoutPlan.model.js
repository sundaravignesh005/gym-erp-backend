const mongoose = require('mongoose');

const workoutPlanSchema = new mongoose.Schema(
  {
    planCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    planName: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
    },
    description: String,
    level: {
      type: String,
      enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
      required: [true, 'Level is required'],
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
    },
    duration: {
      value: Number,
      unit: {
        type: String,
        enum: ['DAYS', 'WEEKS', 'MONTHS'],
        default: 'WEEKS',
      },
    },
    exercises: [
      {
        exercise: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Exercise',
          required: true,
        },
        day: {
          type: String,
          enum: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'],
          required: true,
        },
        sets: Number,
        reps: String,
        duration: String, // e.g., "30 minutes" for cardio
        rest: String, // e.g., "60 seconds"
        notes: String,
        order: Number, // Order of exercise in the day
      },
    ],
    startDate: Date,
    endDate: Date,
    status: {
      type: String,
      enum: ['ACTIVE', 'COMPLETED', 'PAUSED', 'DRAFT'],
      default: 'DRAFT',
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate plan code
workoutPlanSchema.pre('save', async function (next) {
  if (!this.planCode) {
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(4, '0');
    
    this.planCode = `WP-${sequence}`;
  }
  next();
});

workoutPlanSchema.index({ planCode: 1 });
workoutPlanSchema.index({ member: 1 });
workoutPlanSchema.index({ trainer: 1 });
workoutPlanSchema.index({ status: 1 });

// Auto-populate exercises when querying
workoutPlanSchema.pre(/^find/, function (next) {
  this.populate({
    path: 'exercises.exercise',
    select: 'name category difficulty targetMuscles requiredEquipment',
  });
  next();
});

module.exports = mongoose.model('WorkoutPlan', workoutPlanSchema);
