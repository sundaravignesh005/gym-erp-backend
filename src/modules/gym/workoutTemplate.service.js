const WorkoutTemplate = require('./workoutTemplate.model');
const Exercise = require('./exercise.model');
const Trainer = require('./trainer.model');
const ApiError = require('../../utils/ApiError');

/**
 * Get workout templates with filters
 */
async function getWorkoutTemplates(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    category,
    difficulty,
    createdBy,
    status = 'ACTIVE',
    search,
    isPublic,
  } = { ...filters, ...options };

  const query = { status };

  if (category) query.category = category;
  if (difficulty) query.difficulty = difficulty;
  if (createdBy) query.createdBy = createdBy;
  if (isPublic !== undefined) query.isPublic = isPublic === 'true' || isPublic === true;
  if (search) {
    query.$text = { $search: search };
  }

  const skip = (page - 1) * limit;
  const sortOptions = search
    ? { score: { $meta: 'textScore' }, [sortBy]: sortOrder === 'desc' ? -1 : 1 }
    : { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const templates = await WorkoutTemplate.find(query)
    .sort(sortOptions)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await WorkoutTemplate.countDocuments(query);

  return {
    templates,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get workout template by ID
 */
async function getWorkoutTemplateById(templateId) {
  const template = await WorkoutTemplate.findById(templateId);

  if (!template) {
    throw new ApiError(404, 'Workout template not found');
  }

  return template;
}

/**
 * Create workout template
 */
async function createWorkoutTemplate(data) {
  // Validate trainer exists
  if (data.createdBy) {
    const trainer = await Trainer.findById(data.createdBy);
    if (!trainer) {
      throw new ApiError(404, 'Trainer not found');
    }
  }

  // Validate all exercises exist
  if (data.exercises && data.exercises.length > 0) {
    const exerciseIds = data.exercises.map((e) => e.exercise);
    const exercises = await Exercise.find({ _id: { $in: exerciseIds }, isActive: true });

    if (exercises.length !== exerciseIds.length) {
      throw new ApiError(400, 'One or more exercises are invalid or inactive');
    }
  }

  const template = new WorkoutTemplate(data);
  await template.save();

  return template;
}

/**
 * Update workout template
 */
async function updateWorkoutTemplate(templateId, data) {
  const template = await WorkoutTemplate.findById(templateId);

  if (!template) {
    throw new ApiError(404, 'Workout template not found');
  }

  // Validate exercises if being updated
  if (data.exercises && data.exercises.length > 0) {
    const exerciseIds = data.exercises.map((e) => e.exercise);
    const exercises = await Exercise.find({ _id: { $in: exerciseIds }, isActive: true });

    if (exercises.length !== exerciseIds.length) {
      throw new ApiError(400, 'One or more exercises are invalid or inactive');
    }
  }

  Object.assign(template, data);
  await template.save();

  return template;
}

/**
 * Delete workout template
 */
async function deleteWorkoutTemplate(templateId) {
  const template = await WorkoutTemplate.findById(templateId);

  if (!template) {
    throw new ApiError(404, 'Workout template not found');
  }

  // Check if template is being used in active workout plans
  const WorkoutPlan = require('./workoutPlan.model');
  const activePlans = await WorkoutPlan.countDocuments({
    'exercises.template': templateId,
    status: 'ACTIVE',
  });

  if (activePlans > 0) {
    throw new ApiError(
      400,
      'Cannot delete template that is being used in active workout plans. Archive it instead.'
    );
  }

  await template.deleteOne();
}

/**
 * Duplicate workout template
 */
async function duplicateWorkoutTemplate(templateId, newData = {}) {
  const originalTemplate = await WorkoutTemplate.findById(templateId);

  if (!originalTemplate) {
    throw new ApiError(404, 'Workout template not found');
  }

  const duplicateData = {
    ...originalTemplate.toObject(),
    _id: undefined,
    templateCode: undefined,
    name: newData.name || `${originalTemplate.name} (Copy)`,
    description: newData.description || originalTemplate.description,
    createdBy: newData.createdBy || originalTemplate.createdBy,
    isPublic: newData.isPublic !== undefined ? newData.isPublic : false,
    usageCount: 0,
    createdAt: undefined,
    updatedAt: undefined,
  };

  const duplicateTemplate = new WorkoutTemplate(duplicateData);
  await duplicateTemplate.save();

  return duplicateTemplate;
}

/**
 * Archive workout template
 */
async function archiveWorkoutTemplate(templateId) {
  const template = await WorkoutTemplate.findById(templateId);

  if (!template) {
    throw new ApiError(404, 'Workout template not found');
  }

  template.status = 'ARCHIVED';
  await template.save();

  return template;
}

/**
 * Get workout template statistics
 */
async function getWorkoutTemplateStats(filters = {}) {
  const { createdBy } = filters;
  const query = {};

  if (createdBy) query.createdBy = createdBy;

  const stats = await WorkoutTemplate.aggregate([
    { $match: query },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
        avgDuration: { $avg: '$estimatedDuration' },
      },
    },
  ]);

  const totalTemplates = await WorkoutTemplate.countDocuments(query);
  const activeTemplates = await WorkoutTemplate.countDocuments({ ...query, status: 'ACTIVE' });

  return {
    totalTemplates,
    activeTemplates,
    byCategory: stats,
  };
}

/**
 * Increment template usage count
 */
async function incrementTemplateUsage(templateId) {
  const template = await WorkoutTemplate.findById(templateId);

  if (template) {
    template.usageCount += 1;
    await template.save();
  }
}

module.exports = {
  getWorkoutTemplates,
  getWorkoutTemplateById,
  createWorkoutTemplate,
  updateWorkoutTemplate,
  deleteWorkoutTemplate,
  duplicateWorkoutTemplate,
  archiveWorkoutTemplate,
  getWorkoutTemplateStats,
  incrementTemplateUsage,
};
