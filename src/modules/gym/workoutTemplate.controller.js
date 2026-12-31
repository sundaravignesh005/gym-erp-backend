const workoutTemplateService = require('./workoutTemplate.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   GET /api/v1/gym/workout-templates
 * @desc    Get workout templates
 * @access  Private
 */
const getWorkoutTemplates = asyncHandler(async (req, res) => {
  const filters = {
    category: req.query.category,
    difficulty: req.query.difficulty,
    createdBy: req.query.createdBy,
    status: req.query.status,
    search: req.query.search,
    isPublic: req.query.isPublic,
  };

  const options = {
    page: req.query.page,
    limit: req.query.limit,
    sortBy: req.query.sortBy,
    sortOrder: req.query.sortOrder,
  };

  const result = await workoutTemplateService.getWorkoutTemplates(filters, options);

  success(res, {
    data: result.templates,
    message: 'Workout templates retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * @route   GET /api/v1/gym/workout-templates/:id
 * @desc    Get workout template by ID
 * @access  Private
 */
const getWorkoutTemplateById = asyncHandler(async (req, res) => {
  const template = await workoutTemplateService.getWorkoutTemplateById(req.params.id);
  success(res, { data: template, message: 'Workout template retrieved successfully' });
});

/**
 * @route   POST /api/v1/gym/workout-templates
 * @desc    Create workout template
 * @access  Private (Trainer/Admin)
 */
const createWorkoutTemplate = asyncHandler(async (req, res) => {
  const template = await workoutTemplateService.createWorkoutTemplate(req.body);
  success(res, {
    data: template,
    message: 'Workout template created successfully',
    statusCode: 201,
  });
});

/**
 * @route   PUT /api/v1/gym/workout-templates/:id
 * @desc    Update workout template
 * @access  Private (Trainer/Admin)
 */
const updateWorkoutTemplate = asyncHandler(async (req, res) => {
  const template = await workoutTemplateService.updateWorkoutTemplate(req.params.id, req.body);
  success(res, { data: template, message: 'Workout template updated successfully' });
});

/**
 * @route   DELETE /api/v1/gym/workout-templates/:id
 * @desc    Delete workout template
 * @access  Private (Admin)
 */
const deleteWorkoutTemplate = asyncHandler(async (req, res) => {
  await workoutTemplateService.deleteWorkoutTemplate(req.params.id);
  success(res, { data: null, message: 'Workout template deleted successfully' });
});

/**
 * @route   POST /api/v1/gym/workout-templates/:id/duplicate
 * @desc    Duplicate workout template
 * @access  Private (Trainer/Admin)
 */
const duplicateWorkoutTemplate = asyncHandler(async (req, res) => {
  const template = await workoutTemplateService.duplicateWorkoutTemplate(req.params.id, req.body);
  success(res, {
    data: template,
    message: 'Workout template duplicated successfully',
    statusCode: 201,
  });
});

/**
 * @route   PATCH /api/v1/gym/workout-templates/:id/archive
 * @desc    Archive workout template
 * @access  Private (Trainer/Admin)
 */
const archiveWorkoutTemplate = asyncHandler(async (req, res) => {
  const template = await workoutTemplateService.archiveWorkoutTemplate(req.params.id);
  success(res, { data: template, message: 'Workout template archived successfully' });
});

/**
 * @route   GET /api/v1/gym/workout-templates/stats
 * @desc    Get workout template statistics
 * @access  Private
 */
const getWorkoutTemplateStats = asyncHandler(async (req, res) => {
  const filters = {
    createdBy: req.query.createdBy,
  };

  const stats = await workoutTemplateService.getWorkoutTemplateStats(filters);
  success(res, { data: stats, message: 'Statistics retrieved successfully' });
});

module.exports = {
  getWorkoutTemplates,
  getWorkoutTemplateById,
  createWorkoutTemplate,
  updateWorkoutTemplate,
  deleteWorkoutTemplate,
  duplicateWorkoutTemplate,
  archiveWorkoutTemplate,
  getWorkoutTemplateStats,
};
