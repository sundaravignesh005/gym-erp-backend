const mongoose = require('mongoose');

const workoutScheduleSchema = new mongoose.Schema(
  {
    scheduleCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
    workoutPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkoutPlan',
      required: [true, 'Workout plan is required'],
    },
    workoutSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkoutSession',
    },
    scheduledDate: {
      type: Date,
      required: [true, 'Scheduled date is required'],
    },
    scheduledTime: {
      start: String, // e.g., "09:00"
      end: String, // e.g., "10:00"
    },
    dayOfWeek: {
      type: String,
      enum: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'],
    },
    workoutName: {
      type: String,
      required: [true, 'Workout name is required'],
    },
    exercises: [
      {
        exercise: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Exercise',
        },
        sets: Number,
        reps: String,
        duration: String,
        rest: String,
        order: Number,
      },
    ],
    status: {
      type: String,
      enum: ['SCHEDULED', 'COMPLETED', 'MISSED', 'REST_DAY', 'CANCELLED', 'RESCHEDULED'],
      default: 'SCHEDULED',
    },
    isRestDay: {
      type: Boolean,
      default: false,
    },
    completionDate: Date,
    missedReason: String,
    rescheduleReason: String,
    rescheduledFrom: Date,
    rescheduledTo: Date,
    notes: String,
    reminderSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate schedule code
workoutScheduleSchema.pre('save', async function (next) {
  if (!this.scheduleCode) {
    const date = new Date(this.scheduledDate);
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    const count = await this.constructor.countDocuments({
      scheduledDate: {
        $gte: new Date(date.setHours(0, 0, 0, 0)),
        $lt: new Date(date.setHours(23, 59, 59, 999)),
      },
    });

    const sequence = (count + 1).toString().padStart(3, '0');
    this.scheduleCode = `SCH-${year}${month}${day}-${sequence}`;
  }

  // Auto-set day of week
  if (this.scheduledDate && !this.dayOfWeek) {
    const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    this.dayOfWeek = days[new Date(this.scheduledDate).getDay()];
  }

  next();
});

// Indexes
workoutScheduleSchema.index({ scheduleCode: 1 });
workoutScheduleSchema.index({ member: 1, scheduledDate: -1 });
workoutScheduleSchema.index({ trainer: 1, scheduledDate: -1 });
workoutScheduleSchema.index({ workoutPlan: 1 });
workoutScheduleSchema.index({ scheduledDate: 1 });
workoutScheduleSchema.index({ status: 1 });
workoutScheduleSchema.index({ member: 1, status: 1, scheduledDate: -1 });

// Prevent duplicate schedules for same member on same date
workoutScheduleSchema.index(
  { member: 1, scheduledDate: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $nin: ['CANCELLED', 'RESCHEDULED'] },
      isRestDay: false,
    },
  }
);

// Auto-populate when querying
workoutScheduleSchema.pre(/^find/, function (next) {
  this.populate('member', 'firstName lastName memberCode')
    .populate('trainer', 'firstName lastName trainerCode')
    .populate('workoutPlan', 'planName planCode')
    .populate('exercises.exercise', 'name category difficulty');
  next();
});

module.exports = mongoose.model('WorkoutSchedule', workoutScheduleSchema);
