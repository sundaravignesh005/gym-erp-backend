const WorkoutSchedule = require('./workoutSchedule.model');
const WorkoutPlan = require('./workoutPlan.model');
const Member = require('./member.model');
const Trainer = require('./trainer.model');
const ApiError = require('../../utils/ApiError');

/**
 * Get workout schedules with filters
 */
async function getWorkoutSchedules(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 50,
    sortBy = 'scheduledDate',
    sortOrder = 'asc',
    member,
    trainer,
    workoutPlan,
    status,
    fromDate,
    toDate,
  } = { ...filters, ...options };

  const query = {};

  if (member) query.member = member;
  if (trainer) query.trainer = trainer;
  if (workoutPlan) query.workoutPlan = workoutPlan;
  if (status) query.status = status;

  if (fromDate || toDate) {
    query.scheduledDate = {};
    if (fromDate) query.scheduledDate.$gte = new Date(fromDate);
    if (toDate) query.scheduledDate.$lte = new Date(toDate);
  }

  const skip = (page - 1) * limit;
  const sortOptions = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const schedules = await WorkoutSchedule.find(query)
    .sort(sortOptions)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await WorkoutSchedule.countDocuments(query);

  return {
    schedules,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get workout schedule by ID
 */
async function getWorkoutScheduleById(scheduleId) {
  const schedule = await WorkoutSchedule.findById(scheduleId);

  if (!schedule) {
    throw new ApiError(404, 'Workout schedule not found');
  }

  return schedule;
}

/**
 * Create workout schedule
 */
async function createWorkoutSchedule(data) {
  // Validate member exists
  const member = await Member.findById(data.member);
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }

  // Validate workout plan
  const workoutPlan = await WorkoutPlan.findById(data.workoutPlan);
  if (!workoutPlan) {
    throw new ApiError(404, 'Workout plan not found');
  }

  // Validate trainer if provided
  if (data.trainer) {
    const trainer = await Trainer.findById(data.trainer);
    if (!trainer) {
      throw new ApiError(404, 'Trainer not found');
    }
  }

  // Check for duplicate schedule (unless rest day)
  if (!data.isRestDay) {
    const existingSchedule = await WorkoutSchedule.findOne({
      member: data.member,
      scheduledDate: {
        $gte: new Date(new Date(data.scheduledDate).setHours(0, 0, 0, 0)),
        $lt: new Date(new Date(data.scheduledDate).setHours(23, 59, 59, 999)),
      },
      status: { $nin: ['CANCELLED', 'RESCHEDULED'] },
    });

    if (existingSchedule) {
      throw new ApiError(400, 'Member already has a workout scheduled for this date');
    }
  }

  const schedule = new WorkoutSchedule(data);
  await schedule.save();

  return schedule;
}

/**
 * Generate weekly schedule from workout plan
 */
async function generateWeeklySchedule(workoutPlanId, startDate) {
  const workoutPlan = await WorkoutPlan.findById(workoutPlanId);

  if (!workoutPlan) {
    throw new ApiError(404, 'Workout plan not found');
  }

  if (!workoutPlan.exercises || workoutPlan.exercises.length === 0) {
    throw new ApiError(400, 'Workout plan has no exercises');
  }

  const start = new Date(startDate);
  const schedules = [];

  // Group exercises by day
  const exercisesByDay = {};
  workoutPlan.exercises.forEach((ex) => {
    if (!exercisesByDay[ex.day]) {
      exercisesByDay[ex.day] = [];
    }
    exercisesByDay[ex.day].push(ex);
  });

  // Generate schedule for each day
  const dayMap = {
    MONDAY: 1,
    TUESDAY: 2,
    WEDNESDAY: 3,
    THURSDAY: 4,
    FRIDAY: 5,
    SATURDAY: 6,
    SUNDAY: 0,
  };

  for (const [day, exercises] of Object.entries(exercisesByDay)) {
    const targetDay = dayMap[day];
    const currentDay = start.getDay();
    let daysToAdd = targetDay - currentDay;

    if (daysToAdd < 0) {
      daysToAdd += 7;
    }

    const scheduledDate = new Date(start);
    scheduledDate.setDate(start.getDate() + daysToAdd);

    // Sort exercises by order
    const sortedExercises = exercises.sort((a, b) => (a.order || 0) - (b.order || 0));

    const scheduleData = {
      member: workoutPlan.member,
      trainer: workoutPlan.trainer,
      workoutPlan: workoutPlan._id,
      scheduledDate,
      dayOfWeek: day,
      workoutName: `${day} Workout`,
      exercises: sortedExercises.map((ex, idx) => ({
        exercise: ex.exercise,
        sets: ex.sets,
        reps: ex.reps,
        duration: ex.duration,
        rest: ex.rest,
        order: idx + 1,
      })),
      status: 'SCHEDULED',
    };

    const schedule = await createWorkoutSchedule(scheduleData);
    schedules.push(schedule);
  }

  return schedules;
}

/**
 * Update workout schedule
 */
async function updateWorkoutSchedule(scheduleId, data) {
  const schedule = await WorkoutSchedule.findById(scheduleId);

  if (!schedule) {
    throw new ApiError(404, 'Workout schedule not found');
  }

  // Prevent updating completed schedules
  if (schedule.status === 'COMPLETED' && data.status !== 'COMPLETED') {
    throw new ApiError(400, 'Cannot modify a completed workout schedule');
  }

  Object.assign(schedule, data);
  await schedule.save();

  return schedule;
}

/**
 * Reschedule workout
 */
async function rescheduleWorkout(scheduleId, newDate, reason) {
  const schedule = await WorkoutSchedule.findById(scheduleId);

  if (!schedule) {
    throw new ApiError(404, 'Workout schedule not found');
  }

  if (schedule.status === 'COMPLETED') {
    throw new ApiError(400, 'Cannot reschedule a completed workout');
  }

  schedule.status = 'RESCHEDULED';
  schedule.rescheduledFrom = schedule.scheduledDate;
  schedule.rescheduledTo = newDate;
  schedule.rescheduleReason = reason;
  await schedule.save();

  // Create new schedule for the rescheduled date
  const newSchedule = new WorkoutSchedule({
    member: schedule.member,
    trainer: schedule.trainer,
    workoutPlan: schedule.workoutPlan,
    scheduledDate: newDate,
    scheduledTime: schedule.scheduledTime,
    workoutName: schedule.workoutName,
    exercises: schedule.exercises,
    status: 'SCHEDULED',
  });

  await newSchedule.save();

  return newSchedule;
}

/**
 * Mark schedule as completed
 */
async function markAsCompleted(scheduleId, workoutSessionId) {
  const schedule = await WorkoutSchedule.findById(scheduleId);

  if (!schedule) {
    throw new ApiError(404, 'Workout schedule not found');
  }

  schedule.status = 'COMPLETED';
  schedule.completionDate = new Date();
  schedule.workoutSession = workoutSessionId;
  await schedule.save();

  return schedule;
}

/**
 * Mark schedule as missed
 */
async function markAsMissed(scheduleId, reason) {
  const schedule = await WorkoutSchedule.findById(scheduleId);

  if (!schedule) {
    throw new ApiError(404, 'Workout schedule not found');
  }

  schedule.status = 'MISSED';
  schedule.missedReason = reason;
  await schedule.save();

  return schedule;
}

/**
 * Delete workout schedule
 */
async function deleteWorkoutSchedule(scheduleId) {
  const schedule = await WorkoutSchedule.findById(scheduleId);

  if (!schedule) {
    throw new ApiError(404, 'Workout schedule not found');
  }

  if (schedule.status === 'COMPLETED') {
    throw new ApiError(400, 'Cannot delete a completed workout schedule');
  }

  await schedule.deleteOne();
}

/**
 * Get upcoming schedules for a member
 */
async function getUpcomingSchedules(memberId, days = 7) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const endDate = new Date(today);
  endDate.setDate(today.getDate() + days);

  const schedules = await WorkoutSchedule.find({
    member: memberId,
    scheduledDate: { $gte: today, $lte: endDate },
    status: 'SCHEDULED',
  }).sort({ scheduledDate: 1 });

  return schedules;
}

/**
 * Get schedule statistics
 */
async function getScheduleStats(filters = {}) {
  const { member, trainer, fromDate, toDate } = filters;
  const query = {};

  if (member) query.member = member;
  if (trainer) query.trainer = trainer;

  if (fromDate || toDate) {
    query.scheduledDate = {};
    if (fromDate) query.scheduledDate.$gte = new Date(fromDate);
    if (toDate) query.scheduledDate.$lte = new Date(toDate);
  }

  const stats = await WorkoutSchedule.aggregate([
    { $match: query },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
  ]);

  const totalSchedules = await WorkoutSchedule.countDocuments(query);

  const statusCounts = {
    SCHEDULED: 0,
    COMPLETED: 0,
    MISSED: 0,
    CANCELLED: 0,
    RESCHEDULED: 0,
    REST_DAY: 0,
  };

  stats.forEach((stat) => {
    statusCounts[stat._id] = stat.count;
  });

  const completionRate =
    totalSchedules > 0
      ? ((statusCounts.COMPLETED / (totalSchedules - statusCounts.REST_DAY)) * 100).toFixed(2)
      : 0;

  return {
    totalSchedules,
    byStatus: statusCounts,
    completionRate: parseFloat(completionRate),
  };
}

module.exports = {
  getWorkoutSchedules,
  getWorkoutScheduleById,
  createWorkoutSchedule,
  generateWeeklySchedule,
  updateWorkoutSchedule,
  rescheduleWorkout,
  markAsCompleted,
  markAsMissed,
  deleteWorkoutSchedule,
  getUpcomingSchedules,
  getScheduleStats,
};
