const mongoose = require('mongoose');

const workoutProgressSchema = new mongoose.Schema(
  {
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    exercise: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exercise',
      required: [true, 'Exercise is required'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      default: Date.now,
    },
    workoutSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkoutSession',
    },
    sets: Number,
    reps: String,
    weight: Number, // in kg
    duration: Number, // in seconds (for cardio exercises)
    distance: Number, // in meters (for running/cycling)
    personalBest: {
      type: Boolean,
      default: false,
    },
    improvementFromLast: {
      type: Number, // percentage improvement
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

// Indexes
workoutProgressSchema.index({ member: 1, exercise: 1, date: -1 });
workoutProgressSchema.index({ member: 1, date: -1 });
workoutProgressSchema.index({ exercise: 1 });
workoutProgressSchema.index({ personalBest: 1 });

// Check for personal best
workoutProgressSchema.pre('save', async function (next) {
  if (this.weight && !this.isNew) {
    // Find previous best for this member and exercise
    const previousBest = await this.constructor
      .findOne({
        member: this.member,
        exercise: this.exercise,
        _id: { $ne: this._id },
        weight: { $exists: true },
      })
      .sort({ weight: -1 })
      .limit(1);

    if (!previousBest || this.weight > previousBest.weight) {
      this.personalBest = true;
      
      // Calculate improvement
      if (previousBest) {
        this.improvementFromLast = ((this.weight - previousBest.weight) / previousBest.weight) * 100;
      }
    }
  }
  next();
});

module.exports = mongoose.model('WorkoutProgress', workoutProgressSchema);
