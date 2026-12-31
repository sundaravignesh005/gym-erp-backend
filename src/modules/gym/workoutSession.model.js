const mongoose = require('mongoose');

const workoutSessionSchema = new mongoose.Schema(
  {
    sessionCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    workoutPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkoutPlan',
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      default: Date.now,
    },
    startTime: Date,
    endTime: Date,
    status: {
      type: String,
      enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED'],
      default: 'SCHEDULED',
    },
    exercises: [
      {
        exercise: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Exercise',
          required: true,
        },
        plannedSets: Number,
        plannedReps: String,
        plannedWeight: Number,
        completedSets: Number,
        completedReps: String,
        actualWeight: Number,
        completed: {
          type: Boolean,
          default: false,
        },
        skipped: {
          type: Boolean,
          default: false,
        },
        skipReason: String,
        notes: String,
      },
    ],
    totalDuration: Number, // in minutes
    caloriesBurned: Number,
    memberFeedback: {
      rating: {
        type: Number,
        min: 1,
        max: 5,
      },
      comment: String,
      difficulty: {
        type: String,
        enum: ['TOO_EASY', 'JUST_RIGHT', 'TOO_HARD'],
      },
    },
    trainerRemarks: String,
    notes: String,
  },
  {
    timestamps: true,
  }
);

// Auto-generate session code
workoutSessionSchema.pre('save', async function (next) {
  if (!this.sessionCode) {
    const date = new Date(this.date);
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    const count = await this.constructor.countDocuments({
      date: {
        $gte: new Date(date.setHours(0, 0, 0, 0)),
        $lt: new Date(date.setHours(23, 59, 59, 999)),
      },
    });

    const sequence = (count + 1).toString().padStart(3, '0');
    this.sessionCode = `WS-${year}${month}${day}-${sequence}`;
  }

  // Calculate total duration if start and end time are present
  if (this.startTime && this.endTime) {
    const duration = (new Date(this.endTime) - new Date(this.startTime)) / (1000 * 60);
    this.totalDuration = Math.round(duration);
  }

  next();
});

// Indexes
workoutSessionSchema.index({ sessionCode: 1 });
workoutSessionSchema.index({ member: 1, date: -1 });
workoutSessionSchema.index({ trainer: 1, date: -1 });
workoutSessionSchema.index({ date: -1 });
workoutSessionSchema.index({ status: 1 });

module.exports = mongoose.model('WorkoutSession', workoutSessionSchema);
