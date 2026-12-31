const exerciseService = require('./exercise.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   GET /api/v1/gym/exercises
 * @desc    Get all exercises
 * @access  Public
 */
const getExercises = asyncHandler(async (req, res) => {
  const filters = {};
  const options = {
    page: req.query.page,
    limit: req.query.limit,
    sortBy: req.query.sortBy,
    sortOrder: req.query.sortOrder,
    search: req.query.search,
    category: req.query.category,
    difficulty: req.query.difficulty,
    targetMuscle: req.query.targetMuscle,
    equipmentId: req.query.equipmentId,
  };

  const result = await exerciseService.getExercises(filters, options);

  success(res, {
    data: result.exercises,
    message: 'Exercises retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * @route   GET /api/v1/gym/exercises/:id
 * @desc    Get exercise by ID
 * @access  Public
 */
const getExerciseById = asyncHandler(async (req, res) => {
  const exercise = await exerciseService.getExerciseById(req.params.id);
  success(res, { data: exercise, message: 'Exercise retrieved successfully' });
});

/**
 * @route   POST /api/v1/gym/exercises
 * @desc    Create new exercise
 * @access  Private (Trainer/Admin)
 */
const createExercise = asyncHandler(async (req, res) => {
  const exercise = await exerciseService.createExercise(req.body);
  success(res, { data: exercise, message: 'Exercise created successfully', statusCode: 201 });
});

/**
 * @route   PUT /api/v1/gym/exercises/:id
 * @desc    Update exercise
 * @access  Private (Trainer/Admin)
 */
const updateExercise = asyncHandler(async (req, res) => {
  const exercise = await exerciseService.updateExercise(req.params.id, req.body);
  success(res, { data: exercise, message: 'Exercise updated successfully' });
});

/**
 * @route   DELETE /api/v1/gym/exercises/:id
 * @desc    Delete exercise
 * @access  Private (Admin)
 */
const deleteExercise = asyncHandler(async (req, res) => {
  await exerciseService.deleteExercise(req.params.id);
  success(res, { data: null, message: 'Exercise deleted successfully' });
});

/**
 * @route   GET /api/v1/gym/exercises/group-by/category
 * @desc    Get exercises grouped by category
 * @access  Public
 */
const getExercisesByCategory = asyncHandler(async (req, res) => {
  const exercises = await exerciseService.getExercisesByCategory();
  success(res, { data: exercises, message: 'Exercises by category retrieved successfully' });
});

/**
 * @route   GET /api/v1/gym/exercises/group-by/muscle
 * @desc    Get exercises grouped by muscle
 * @access  Public
 */
const getExercisesByMuscle = asyncHandler(async (req, res) => {
  const exercises = await exerciseService.getExercisesByMuscle();
  success(res, { data: exercises, message: 'Exercises by muscle retrieved successfully' });
});

/**
 * @route   GET /api/v1/gym/exercises/stats
 * @desc    Get exercise statistics
 * @access  Public
 */
const getExerciseStats = asyncHandler(async (req, res) => {
  const stats = await exerciseService.getExerciseStats();
  success(res, { data: stats, message: 'Exercise statistics retrieved successfully' });
});

module.exports = {
  getExercises,
  getExerciseById,
  createExercise,
  updateExercise,
  deleteExercise,
  getExercisesByCategory,
  getExercisesByMuscle,
  getExerciseStats,
};
