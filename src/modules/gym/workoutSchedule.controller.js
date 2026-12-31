const workoutScheduleService = require('./workoutSchedule.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   GET /api/v1/gym/workout-schedules
 * @desc    Get workout schedules
 * @access  Private
 */
const getWorkoutSchedules = asyncHandler(async (req, res) => {
  const filters = {
    member: req.query.member,
    trainer: req.query.trainer,
    workoutPlan: req.query.workoutPlan,
    status: req.query.status,
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
  };

  const options = {
    page: req.query.page,
    limit: req.query.limit,
    sortBy: req.query.sortBy,
    sortOrder: req.query.sortOrder,
  };

  const result = await workoutScheduleService.getWorkoutSchedules(filters, options);

  success(res, {
    data: result.schedules,
    message: 'Workout schedules retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * @route   GET /api/v1/gym/workout-schedules/:id
 * @desc    Get workout schedule by ID
 * @access  Private
 */
const getWorkoutScheduleById = asyncHandler(async (req, res) => {
  const schedule = await workoutScheduleService.getWorkoutScheduleById(req.params.id);
  success(res, { data: schedule, message: 'Workout schedule retrieved successfully' });
});

/**
 * @route   POST /api/v1/gym/workout-schedules
 * @desc    Create workout schedule
 * @access  Private (Trainer/Admin)
 */
const createWorkoutSchedule = asyncHandler(async (req, res) => {
  const schedule = await workoutScheduleService.createWorkoutSchedule(req.body);
  success(res, {
    data: schedule,
    message: 'Workout schedule created successfully',
    statusCode: 201,
  });
});

/**
 * @route   POST /api/v1/gym/workout-schedules/generate-weekly
 * @desc    Generate weekly schedule from workout plan
 * @access  Private (Trainer/Admin)
 */
const generateWeeklySchedule = asyncHandler(async (req, res) => {
  const { member, workoutPlan, startDate } = req.body;
  
  if (!member || !workoutPlan || !startDate) {
    return res.status(400).json({
      success: false,
      message: 'Member, workoutPlan, and startDate are required',
    });
  }
  
  const schedules = await workoutScheduleService.generateWeeklySchedule(workoutPlan, startDate, member);
  success(res, {
    data: schedules,
    message: 'Weekly schedule generated successfully',
    statusCode: 201,
  });
});

/**
 * @route   PUT /api/v1/gym/workout-schedules/:id
 * @desc    Update workout schedule
 * @access  Private (Trainer/Admin)
 */
const updateWorkoutSchedule = asyncHandler(async (req, res) => {
  const schedule = await workoutScheduleService.updateWorkoutSchedule(req.params.id, req.body);
  success(res, { data: schedule, message: 'Workout schedule updated successfully' });
});

/**
 * @route   PATCH /api/v1/gym/workout-schedules/:id/reschedule
 * @desc    Reschedule workout
 * @access  Private (Trainer/Admin)
 */
const rescheduleWorkout = asyncHandler(async (req, res) => {
  const { newDate, reason } = req.body;
  const schedule = await workoutScheduleService.rescheduleWorkout(req.params.id, newDate, reason);
  success(res, { data: schedule, message: 'Workout rescheduled successfully' });
});

/**
 * @route   PATCH /api/v1/gym/workout-schedules/:id/complete
 * @desc    Mark schedule as completed
 * @access  Private (Trainer/Admin)
 */
const markAsCompleted = asyncHandler(async (req, res) => {
  const { workoutSessionId } = req.body;
  const schedule = await workoutScheduleService.markAsCompleted(req.params.id, workoutSessionId);
  success(res, { data: schedule, message: 'Workout marked as completed' });
});

/**
 * @route   PATCH /api/v1/gym/workout-schedules/:id/missed
 * @desc    Mark schedule as missed
 * @access  Private (Trainer/Admin)
 */
const markAsMissed = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const schedule = await workoutScheduleService.markAsMissed(req.params.id, reason);
  success(res, { data: schedule, message: 'Workout marked as missed' });
});

/**
 * @route   DELETE /api/v1/gym/workout-schedules/:id
 * @desc    Delete workout schedule
 * @access  Private (Admin)
 */
const deleteWorkoutSchedule = asyncHandler(async (req, res) => {
  await workoutScheduleService.deleteWorkoutSchedule(req.params.id);
  success(res, { data: null, message: 'Workout schedule deleted successfully' });
});

/**
 * @route   GET /api/v1/gym/workout-schedules/member/:memberId/upcoming
 * @desc    Get upcoming schedules for a member
 * @access  Private
 */
const getUpcomingSchedules = asyncHandler(async (req, res) => {
  const days = parseInt(req.query.days) || 7;
  const schedules = await workoutScheduleService.getUpcomingSchedules(req.params.memberId, days);
  success(res, { data: schedules, message: 'Upcoming schedules retrieved successfully' });
});

/**
 * @route   GET /api/v1/gym/workout-schedules/stats
 * @desc    Get schedule statistics
 * @access  Private
 */
const getScheduleStats = asyncHandler(async (req, res) => {
  const filters = {
    member: req.query.member,
    trainer: req.query.trainer,
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
  };

  const stats = await workoutScheduleService.getScheduleStats(filters);
  success(res, { data: stats, message: 'Statistics retrieved successfully' });
});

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
