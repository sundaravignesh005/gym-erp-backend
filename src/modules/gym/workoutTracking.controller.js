const workoutTrackingService = require('./workoutTracking.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   POST /api/v1/gym/workout-sessions
 * @desc    Create workout session
 * @access  Private (Trainer/Admin)
 */
const createWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutTrackingService.createWorkoutSession(req.body);
  success(res, { data: session, message: 'Workout session created successfully', statusCode: 201 });
});

/**
 * @route   GET /api/v1/gym/workout-sessions
 * @desc    Get workout sessions
 * @access  Private
 */
const getWorkoutSessions = asyncHandler(async (req, res) => {
  const filters = {};
  const options = {
    page: req.query.page,
    limit: req.query.limit,
    sortBy: req.query.sortBy,
    sortOrder: req.query.sortOrder,
    member: req.query.member,
    trainer: req.query.trainer,
    status: req.query.status,
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
  };

  const result = await workoutTrackingService.getWorkoutSessions(filters, options);
  success(res, { data: result.sessions, message: 'Workout sessions retrieved successfully', meta: result.pagination });
});

/**
 * @route   GET /api/v1/gym/workout-sessions/member/:memberId/today
 * @desc    Get today's workout for member
 * @access  Private (Member/Trainer/Admin)
 */
const getTodayWorkout = asyncHandler(async (req, res) => {
  const session = await workoutTrackingService.getTodayWorkout(req.params.memberId);
  success(res, { data: session, message: session ? 'Today\'s workout retrieved successfully' : 'No workout scheduled for today' });
});

/**
 * @route   PUT /api/v1/gym/workout-sessions/:id
 * @desc    Update workout session
 * @access  Private (Trainer/Admin)
 */
const updateWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutTrackingService.updateWorkoutSession(req.params.id, req.body);
  success(res, { data: session, message: 'Workout session updated successfully' });
});

/**
 * @route   PATCH /api/v1/gym/workout-sessions/:id/complete
 * @desc    Complete workout session
 * @access  Private (Member/Trainer)
 */
const completeWorkoutSession = asyncHandler(async (req, res) => {
  const session = await workoutTrackingService.completeWorkoutSession(req.params.id, req.body);
  success(res, { data: session, message: 'Workout session completed successfully' });
});

/**
 * @route   GET /api/v1/gym/workout-progress/member/:memberId
 * @desc    Get workout progress for member
 * @access  Private
 */
const getMemberProgress = asyncHandler(async (req, res) => {
  const progress = await workoutTrackingService.getMemberProgress(
    req.params.memberId,
    req.query.exerciseId,
    {
      limit: req.query.limit,
      fromDate: req.query.fromDate,
      toDate: req.query.toDate,
    }
  );
  success(res, { data: progress, message: 'Workout progress retrieved successfully' });
});

/**
 * @route   GET /api/v1/gym/workout-progress/member/:memberId/personal-bests
 * @desc    Get personal bests for member
 * @access  Private
 */
const getPersonalBests = asyncHandler(async (req, res) => {
  const bests = await workoutTrackingService.getPersonalBests(req.params.memberId);
  success(res, { data: bests, message: 'Personal bests retrieved successfully' });
});

/**
 * @route   GET /api/v1/gym/workout-stats/member/:memberId
 * @desc    Get workout statistics for member
 * @access  Private
 */
const getMemberWorkoutStats = asyncHandler(async (req, res) => {
  const stats = await workoutTrackingService.getMemberWorkoutStats(req.params.memberId, {
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
  });
  success(res, { data: stats, message: 'Workout statistics retrieved successfully' });
});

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
