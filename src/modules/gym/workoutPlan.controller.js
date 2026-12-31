const workoutPlanService = require('./workoutPlan.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   GET /api/v1/gym/workout-plans
 * @desc    Get workout plans
 * @access  Private
 */
const getWorkoutPlans = asyncHandler(async (req, res) => {
  const filters = {
    member: req.query.member,
    trainer: req.query.trainer,
    status: req.query.status,
    level: req.query.level,
  };

  const options = {
    page: req.query.page,
    limit: req.query.limit,
    sortBy: req.query.sortBy,
    sortOrder: req.query.sortOrder,
  };

  const result = await workoutPlanService.getWorkoutPlans(filters, options);

  success(res, {
    data: result.plans,
    message: 'Workout plans retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * @route   GET /api/v1/gym/workout-plans/:id
 * @desc    Get workout plan by ID
 * @access  Private
 */
const getWorkoutPlanById = asyncHandler(async (req, res) => {
  const plan = await workoutPlanService.getWorkoutPlanById(req.params.id);
  success(res, { data: plan, message: 'Workout plan retrieved successfully' });
});

/**
 * @route   POST /api/v1/gym/workout-plans
 * @desc    Create workout plan
 * @access  Private (Trainer/Admin)
 */
const createWorkoutPlan = asyncHandler(async (req, res) => {
  const plan = await workoutPlanService.createWorkoutPlan(req.body);
  success(res, {
    data: plan,
    message: 'Workout plan created successfully',
    statusCode: 201,
  });
});

/**
 * @route   PUT /api/v1/gym/workout-plans/:id
 * @desc    Update workout plan
 * @access  Private (Trainer/Admin)
 */
const updateWorkoutPlan = asyncHandler(async (req, res) => {
  const plan = await workoutPlanService.updateWorkoutPlan(req.params.id, req.body);
  success(res, { data: plan, message: 'Workout plan updated successfully' });
});

/**
 * @route   DELETE /api/v1/gym/workout-plans/:id
 * @desc    Delete workout plan
 * @access  Private (Admin)
 */
const deleteWorkoutPlan = asyncHandler(async (req, res) => {
  await workoutPlanService.deleteWorkoutPlan(req.params.id);
  success(res, { data: null, message: 'Workout plan deleted successfully' });
});

/**
 * @route   GET /api/v1/gym/workout-plans/member/:memberId/assessment-context
 * @desc    Get member's fitness assessment context for planning
 * @access  Private (Trainer/Admin)
 */
const getMemberAssessmentContext = asyncHandler(async (req, res) => {
  const context = await workoutPlanService.getMemberAssessmentContext(req.params.memberId);
  success(res, {
    data: context,
    message: 'Assessment context retrieved successfully',
  });
});

/**
 * @route   PATCH /api/v1/gym/workout-plans/:id/activate
 * @desc    Activate workout plan
 * @access  Private (Trainer/Admin)
 */
const activateWorkoutPlan = asyncHandler(async (req, res) => {
  const plan = await workoutPlanService.activateWorkoutPlan(req.params.id);
  success(res, { data: plan, message: 'Workout plan activated successfully' });
});

/**
 * @route   PATCH /api/v1/gym/workout-plans/:id/complete
 * @desc    Complete workout plan
 * @access  Private (Trainer/Admin)
 */
const completeWorkoutPlan = asyncHandler(async (req, res) => {
  const plan = await workoutPlanService.completeWorkoutPlan(req.params.id);
  success(res, { data: plan, message: 'Workout plan completed successfully' });
});

/**
 * @route   GET /api/v1/gym/workout-plans/stats
 * @desc    Get workout plan statistics
 * @access  Private
 */
const getWorkoutPlanStats = asyncHandler(async (req, res) => {
  const filters = {
    member: req.query.member,
    trainer: req.query.trainer,
  };

  const stats = await workoutPlanService.getWorkoutPlanStats(filters);
  success(res, { data: stats, message: 'Statistics retrieved successfully' });
});

module.exports = {
  getWorkoutPlans,
  getWorkoutPlanById,
  createWorkoutPlan,
  updateWorkoutPlan,
  deleteWorkoutPlan,
  getMemberAssessmentContext,
  activateWorkoutPlan,
  completeWorkoutPlan,
  getWorkoutPlanStats,
};
