const WorkoutPlan = require('./workoutPlan.model');
const Member = require('./member.model');
const Trainer = require('./trainer.model');
const FitnessAssessment = require('./fitnessAssessment.model');
const ApiError = require('../../utils/ApiError');

/**
 * Get workout plans with filters
 */
async function getWorkoutPlans(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    member,
    trainer,
    status,
    level,
  } = { ...filters, ...options };

  const query = {};

  if (member) query.member = member;
  if (trainer) query.trainer = trainer;
  if (status) query.status = status;
  if (level) query.level = level;

  const skip = (page - 1) * limit;
  const sortOptions = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const plans = await WorkoutPlan.find(query)
    .populate('member', 'firstName lastName memberCode email')
    .populate('trainer', 'firstName lastName trainerCode')
    .populate('exercises.exercise')
    .sort(sortOptions)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await WorkoutPlan.countDocuments(query);

  return {
    plans,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get workout plan by ID
 */
async function getWorkoutPlanById(planId) {
  const plan = await WorkoutPlan.findById(planId)
    .populate('member', 'firstName lastName memberCode email phone healthMetrics')
    .populate('trainer', 'firstName lastName trainerCode specializations')
    .populate('exercises.exercise');

  if (!plan) {
    throw new ApiError(404, 'Workout plan not found');
  }

  return plan;
}

/**
 * Create workout plan with fitness assessment integration
 */
async function createWorkoutPlan(data) {
  // Validate member exists
  const member = await Member.findById(data.member);
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }

  // Validate trainer if provided
  if (data.trainer) {
    const trainer = await Trainer.findById(data.trainer);
    if (!trainer) {
      throw new ApiError(404, 'Trainer not found');
    }
  }

  // Get latest fitness assessment for context (if available)
  let assessmentContext = null;
  if (data.member) {
    assessmentContext = await FitnessAssessment.findOne({ member: data.member })
      .sort({ date: -1 })
      .select('fitnessGoals currentFitnessLevel measurements');
  }

  const plan = new WorkoutPlan(data);
  await plan.save();

  // Send WhatsApp notification for new workout plan
  try {
    const whatsappService = require('./whatsappNotification.service');
    await whatsappService.sendWorkoutUpdateMessage(
      plan.member,
      plan.planName || 'Your Custom Workout Plan'
    );
  } catch (err) {
    console.warn('[createWorkoutPlan] WhatsApp notification failed:', err.message);
  }

  return plan.populate('member trainer exercises.exercise');
}

/**
 * Update workout plan
 */
async function updateWorkoutPlan(planId, data) {
  const plan = await WorkoutPlan.findById(planId);

  if (!plan) {
    throw new ApiError(404, 'Workout plan not found');
  }

  // Prevent updating completed plans
  if (plan.status === 'COMPLETED' && data.status !== 'COMPLETED') {
    throw new ApiError(400, 'Cannot modify a completed workout plan');
  }

  // Validate trainer if being updated
  if (data.trainer && data.trainer !== plan.trainer?.toString()) {
    const trainer = await Trainer.findById(data.trainer);
    if (!trainer) {
      throw new ApiError(404, 'Trainer not found');
    }
  }

  Object.assign(plan, data);
  await plan.save();

  // Send WhatsApp notification for workout plan update
  try {
    const whatsappService = require('./whatsappNotification.service');
    await whatsappService.sendWorkoutUpdateMessage(
      plan.member,
      plan.planName || 'Your Custom Workout Plan'
    );
  } catch (err) {
    console.warn('[updateWorkoutPlan] WhatsApp notification failed:', err.message);
  }

  return plan.populate('member trainer exercises.exercise');
}

/**
 * Delete workout plan
 */
async function deleteWorkoutPlan(planId) {
  const plan = await WorkoutPlan.findById(planId);

  if (!plan) {
    throw new ApiError(404, 'Workout plan not found');
  }

  // Check if plan has active sessions
  const WorkoutSession = require('./workoutSession.model');
  const activeSessions = await WorkoutSession.countDocuments({
    workoutPlan: planId,
    status: { $in: ['SCHEDULED', 'IN_PROGRESS'] },
  });

  if (activeSessions > 0) {
    throw new ApiError(
      400,
      'Cannot delete workout plan with active or scheduled sessions. Please complete or cancel them first.'
    );
  }

  await plan.deleteOne();
}

/**
 * Get member's fitness assessment context for workout planning
 */
async function getMemberAssessmentContext(memberId) {
  const assessment = await FitnessAssessment.findOne({ member: memberId })
    .sort({ date: -1 })
    .populate('trainer', 'firstName lastName specializations');

  if (!assessment) {
    return null;
  }

  return {
    fitnessGoals: assessment.fitnessGoals || [],
    currentLevel: assessment.currentFitnessLevel || 'BEGINNER',
    measurements: assessment.measurements || {},
    recommendations: assessment.recommendations || '',
    trainerNotes: assessment.trainerNotes || '',
    assessmentDate: assessment.date,
  };
}

/**
 * Activate workout plan
 */
async function activateWorkoutPlan(planId) {
  const plan = await WorkoutPlan.findById(planId);

  if (!plan) {
    throw new ApiError(404, 'Workout plan not found');
  }

  if (plan.status === 'ACTIVE') {
    throw new ApiError(400, 'Workout plan is already active');
  }

  if (!plan.exercises || plan.exercises.length === 0) {
    throw new ApiError(400, 'Cannot activate workout plan without exercises');
  }

  plan.status = 'ACTIVE';
  plan.startDate = new Date();
  await plan.save();

  return plan.populate('member trainer exercises.exercise');
}

/**
 * Complete workout plan
 */
async function completeWorkoutPlan(planId) {
  const plan = await WorkoutPlan.findById(planId);

  if (!plan) {
    throw new ApiError(404, 'Workout plan not found');
  }

  plan.status = 'COMPLETED';
  plan.endDate = new Date();
  await plan.save();

  return plan.populate('member trainer exercises.exercise');
}

/**
 * Get workout plan statistics
 */
async function getWorkoutPlanStats(filters = {}) {
  const { member, trainer } = filters;
  const query = {};

  if (member) query.member = member;
  if (trainer) query.trainer = trainer;

  const stats = await WorkoutPlan.aggregate([
    { $match: query },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
  ]);

  const totalPlans = await WorkoutPlan.countDocuments(query);

  const statusCounts = {
    ACTIVE: 0,
    COMPLETED: 0,
    PAUSED: 0,
    DRAFT: 0,
  };

  stats.forEach((stat) => {
    statusCounts[stat._id] = stat.count;
  });

  return {
    totalPlans,
    byStatus: statusCounts,
  };
}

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
