const Exercise = require('./exercise.model');
const ApiError = require('../../utils/ApiError');

/**
 * Get all exercises with filters and pagination
 */
async function getExercises(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'name',
    sortOrder = 'asc',
    search,
    category,
    difficulty,
    targetMuscle,
    equipmentId,
  } = options;

  const query = { ...filters };

  // Text search
  if (search) {
    query.$text = { $search: search };
  }

  // Category filter
  if (category) {
    query.category = category;
  }

  // Difficulty filter
  if (difficulty) {
    query.difficulty = difficulty;
  }

  // Target muscle filter
  if (targetMuscle) {
    query.targetMuscles = targetMuscle;
  }

  // Equipment filter
  if (equipmentId) {
    query.requiredEquipment = equipmentId;
  }

  // Only active exercises by default
  if (query.isActive === undefined) {
    query.isActive = true;
  }

  const skip = (page - 1) * limit;
  const sortOptions = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const exercises = await Exercise.find(query)
    .populate('requiredEquipment', 'name category')
    .populate('alternatives', 'name difficulty')
    .populate('createdBy', 'firstName lastName')
    .sort(sortOptions)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Exercise.countDocuments(query);

  return {
    exercises,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get exercise by ID
 */
async function getExerciseById(id) {
  const exercise = await Exercise.findById(id)
    .populate('requiredEquipment', 'name category condition isAvailable')
    .populate('alternatives', 'name difficulty category')
    .populate('createdBy', 'firstName lastName');

  if (!exercise) {
    throw new ApiError(404, 'Exercise not found');
  }

  return exercise;
}

/**
 * Create new exercise
 */
async function createExercise(data) {
  const exercise = new Exercise(data);
  await exercise.save();
  return exercise.populate('requiredEquipment createdBy');
}

/**
 * Update exercise
 */
async function updateExercise(id, data) {
  const exercise = await Exercise.findById(id);

  if (!exercise) {
    throw new ApiError(404, 'Exercise not found');
  }

  Object.assign(exercise, data);
  await exercise.save();

  return exercise.populate('requiredEquipment alternatives createdBy');
}

/**
 * Delete exercise
 */
async function deleteExercise(id) {
  const exercise = await Exercise.findById(id);

  if (!exercise) {
    throw new ApiError(404, 'Exercise not found');
  }

  await exercise.deleteOne();
  return exercise;
}

/**
 * Get exercises by category
 */
async function getExercisesByCategory() {
  const exercises = await Exercise.aggregate([
    { $match: { isActive: true } },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
        exercises: {
          $push: {
            id: '$_id',
            name: '$name',
            difficulty: '$difficulty',
          },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return exercises;
}

/**
 * Get exercises by muscle group
 */
async function getExercisesByMuscle() {
  const exercises = await Exercise.aggregate([
    { $match: { isActive: true } },
    { $unwind: '$targetMuscles' },
    {
      $group: {
        _id: '$targetMuscles',
        count: { $sum: 1 },
        exercises: {
          $push: {
            id: '$_id',
            name: '$name',
            difficulty: '$difficulty',
            category: '$category',
          },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return exercises;
}

/**
 * Get exercise statistics
 */
async function getExerciseStats() {
  const total = await Exercise.countDocuments({ isActive: true });
  const byCategory = await Exercise.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const byDifficulty = await Exercise.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$difficulty', count: { $sum: 1 } } },
  ]);

  return {
    total,
    byCategory,
    byDifficulty,
  };
}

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
