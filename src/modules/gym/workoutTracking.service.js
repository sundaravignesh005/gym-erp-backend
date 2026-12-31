const WorkoutSession = require('./workoutSession.model');
const WorkoutProgress = require('./workoutProgress.model');
const WorkoutPlan = require('./workoutPlan.model');
const ApiError = require('../../utils/ApiError');

/**
 * Create a workout session
 */
async function createWorkoutSession(data) {
  const session = new WorkoutSession(data);
  await session.save();
  return session.populate('member trainer workoutPlan exercises.exercise');
}

/**
 * Get workout sessions with filters
 */
async function getWorkoutSessions(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'date',
    sortOrder = 'desc',
    member,
    trainer,
    status,
    fromDate,
    toDate,
  } = options;

  const query = { ...filters };

  if (member) query.member = member;
  if (trainer) query.trainer = trainer;
  if (status) query.status = status;

  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) query.date.$lte = new Date(toDate);
  }

  const skip = (page - 1) * limit;
  const sortOptions = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const sessions = await WorkoutSession.find(query)
    .populate('member', 'firstName lastName memberCode')
    .populate('trainer', 'firstName lastName trainerCode')
    .populate('workoutPlan', 'planName planCode')
    .populate('exercises.exercise', 'name category difficulty')
    .sort(sortOptions)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await WorkoutSession.countDocuments(query);

  return {
    sessions,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get today's workout for a member
 */
async function getTodayWorkout(memberId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const session = await WorkoutSession.findOne({
    member: memberId,
    date: { $gte: today, $lt: tomorrow },
  })
    .populate('workoutPlan', 'planName planCode')
    .populate('trainer', 'firstName lastName')
    .populate('exercises.exercise', 'name category difficulty instructions videoUrl');

  return session;
}

/**
 * Update workout session
 */
async function updateWorkoutSession(sessionId, data) {
  const session = await WorkoutSession.findById(sessionId);

  if (!session) {
    throw new ApiError(404, 'Workout session not found');
  }

  Object.assign(session, data);
  await session.save();

  return session.populate('member trainer workoutPlan exercises.exercise');
}

/**
 * Complete a workout session
 */
async function completeWorkoutSession(sessionId, completionData) {
  const session = await WorkoutSession.findById(sessionId);

  if (!session) {
    throw new ApiError(404, 'Workout session not found');
  }

  session.status = 'COMPLETED';
  session.endTime = completionData.endTime || new Date();
  
  if (completionData.exercises) {
    session.exercises = completionData.exercises;
  }

  if (completionData.memberFeedback) {
    session.memberFeedback = completionData.memberFeedback;
  }

  if (completionData.trainerRemarks) {
    session.trainerRemarks = completionData.trainerRemarks;
  }

  if (completionData.caloriesBurned) {
    session.caloriesBurned = completionData.caloriesBurned;
  }

  await session.save();

  // Create progress records for completed exercises
  if (completionData.exercises) {
    for (const ex of completionData.exercises) {
      if (ex.completed && ex.actualWeight) {
        await WorkoutProgress.create({
          member: session.member,
          exercise: ex.exercise,
          date: session.date,
          workoutSession: session._id,
          sets: ex.completedSets,
          reps: ex.completedReps,
          weight: ex.actualWeight,
          notes: ex.notes,
        });
      }
    }
  }

  return session.populate('member trainer workoutPlan exercises.exercise');
}

/**
 * Get workout progress for a member
 */
async function getMemberProgress(memberId, exerciseId = null, options = {}) {
  const { limit = 30, fromDate, toDate } = options;

  const query = { member: memberId };
  
  if (exerciseId) {
    query.exercise = exerciseId;
  }

  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) query.date.$lte = new Date(toDate);
  }

  const progress = await WorkoutProgress.find(query)
    .populate('exercise', 'name category')
    .sort({ date: -1 })
    .limit(limit);

  return progress;
}

/**
 * Get personal bests for a member
 */
async function getPersonalBests(memberId) {
  const bests = await WorkoutProgress.find({
    member: memberId,
    personalBest: true,
  })
    .populate('exercise', 'name category')
    .sort({ date: -1 });

  return bests;
}

/**
 * Get workout statistics for a member
 */
async function getMemberWorkoutStats(memberId, options = {}) {
  const { fromDate, toDate } = options;

  const matchQuery = { member: memberId };

  if (fromDate || toDate) {
    matchQuery.date = {};
    if (fromDate) matchQuery.date.$gte = new Date(fromDate);
    if (toDate) matchQuery.date.$lte = new Date(toDate);
  }

  const stats = await WorkoutSession.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: null,
        totalSessions: { $sum: 1 },
        completedSessions: {
          $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] },
        },
        skippedSessions: {
          $sum: { $cond: [{ $eq: ['$status', 'SKIPPED'] }, 1, 0] },
        },
        totalDuration: { $sum: '$totalDuration' },
        totalCalories: { $sum: '$caloriesBurned' },
        avgRating: { $avg: '$memberFeedback.rating' },
      },
    },
  ]);

  return stats[0] || {
    totalSessions: 0,
    completedSessions: 0,
    skippedSessions: 0,
    totalDuration: 0,
    totalCalories: 0,
    avgRating: 0,
  };
}

module.exports = {
  createWorkoutSession,
  getWorkoutSessions,
  getTodayWorkout,
  updateWorkoutSession,
  completeWorkoutSession,
  getMemberProgress,
  getPersonalBests,
  getMemberWorkoutStats,
};
