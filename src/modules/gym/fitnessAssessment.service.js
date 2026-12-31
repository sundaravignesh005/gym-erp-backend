const FitnessAssessment = require('./fitnessAssessment.model');
const ApiError = require('../../utils/ApiError');

/**
 * Create fitness assessment
 */
async function createAssessment(data) {
  const assessment = new FitnessAssessment(data);
  await assessment.save();
  return assessment.populate('member trainer');
}

/**
 * Get assessments with filters
 */
async function getAssessments(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'date',
    sortOrder = 'desc',
    member,
    trainer,
    type,
    fromDate,
    toDate,
  } = options;

  const query = { ...filters };

  if (member) query.member = member;
  if (trainer) query.trainer = trainer;
  if (type) query.type = type;

  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) query.date.$lte = new Date(toDate);
  }

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const assessments = await FitnessAssessment.find(query)
    .populate('member', 'firstName lastName memberCode email phone')
    .populate('trainer', 'firstName lastName trainerCode email phone')
    .sort(sort)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await FitnessAssessment.countDocuments(query);

  return {
    assessments,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get assessment by ID
 */
async function getAssessmentById(assessmentId) {
  const assessment = await FitnessAssessment.findById(assessmentId)
    .populate('member', 'firstName lastName memberCode email phone')
    .populate('trainer', 'firstName lastName trainerCode email phone');

  if (!assessment) {
    throw new ApiError(404, 'Assessment not found');
  }

  return assessment;
}

/**
 * Update assessment
 */
async function updateAssessment(assessmentId, updateData) {
  const assessment = await FitnessAssessment.findById(assessmentId);

  if (!assessment) {
    throw new ApiError(404, 'Assessment not found');
  }

  Object.assign(assessment, updateData);
  await assessment.save();

  return assessment.populate('member trainer');
}

/**
 * Delete assessment
 */
async function deleteAssessment(assessmentId) {
  const assessment = await FitnessAssessment.findById(assessmentId);

  if (!assessment) {
    throw new ApiError(404, 'Assessment not found');
  }

  await assessment.deleteOne();
  return assessment;
}

/**
 * Get member's assessment history
 */
async function getMemberAssessmentHistory(memberId, options = {}) {
  const { limit = 10, type } = options;

  const query = { member: memberId };
  if (type) query.type = type;

  const assessments = await FitnessAssessment.find(query)
    .populate('trainer', 'firstName lastName trainerCode')
    .sort({ date: -1 })
    .limit(parseInt(limit));

  return assessments;
}

/**
 * Get member's progress comparison (current vs previous)
 */
async function getMemberProgressComparison(memberId) {
  const assessments = await FitnessAssessment.find({ member: memberId })
    .sort({ date: -1 })
    .limit(2);

  if (assessments.length === 0) {
    throw new ApiError(404, 'No assessments found for this member');
  }

  const current = assessments[0];
  const previous = assessments.length > 1 ? assessments[1] : null;

  // Calculate changes
  const comparison = {
    current: current,
    previous: previous,
    changes: null,
  };

  if (previous) {
    comparison.changes = {
      weight: calculateChange(previous.measurements.weight, current.measurements.weight),
      bmi: calculateChange(previous.measurements.bmi, current.measurements.bmi),
      bodyFat: calculateChange(previous.measurements.bodyFatPercentage, current.measurements.bodyFatPercentage),
      muscleMass: calculateChange(previous.measurements.muscleMass, current.measurements.muscleMass),
      chest: calculateChange(previous.measurements.chest, current.measurements.chest),
      waist: calculateChange(previous.measurements.waist, current.measurements.waist),
      hips: calculateChange(previous.measurements.hips, current.measurements.hips),
      arms: calculateChange(previous.measurements.arms, current.measurements.arms),
      thighs: calculateChange(previous.measurements.thighs, current.measurements.thighs),
      pushUps: calculateChange(previous.fitnessTests.pushUps, current.fitnessTests.pushUps),
      sitUps: calculateChange(previous.fitnessTests.sitUps, current.fitnessTests.sitUps),
      plankDuration: calculateChange(previous.fitnessTests.plankDuration, current.fitnessTests.plankDuration),
      vo2Max: calculateChange(previous.fitnessTests.vo2Max, current.fitnessTests.vo2Max),
    };
  }

  return comparison;
}

/**
 * Helper: Calculate change between two values
 */
function calculateChange(oldValue, newValue) {
  if (!oldValue || !newValue) return null;
  
  const difference = newValue - oldValue;
  const percentageChange = ((difference / oldValue) * 100).toFixed(2);
  
  return {
    old: oldValue,
    new: newValue,
    difference: parseFloat(difference.toFixed(2)),
    percentageChange: parseFloat(percentageChange),
  };
}

/**
 * Get assessments due for members (based on nextAssessmentDate)
 */
async function getUpcomingAssessments(daysAhead = 7) {
  const today = new Date();
  const futureDate = new Date();
  futureDate.setDate(today.getDate() + daysAhead);

  // Get latest assessment for each member
  const assessments = await FitnessAssessment.aggregate([
    {
      $sort: { member: 1, date: -1 },
    },
    {
      $group: {
        _id: '$member',
        latestAssessment: { $first: '$$ROOT' },
      },
    },
    {
      $replaceRoot: { newRoot: '$latestAssessment' },
    },
    {
      $match: {
        nextAssessmentDate: { $gte: today, $lte: futureDate },
      },
    },
  ]);

  // Populate member and trainer
  await FitnessAssessment.populate(assessments, [
    { path: 'member', select: 'firstName lastName memberCode email phone' },
    { path: 'trainer', select: 'firstName lastName trainerCode' },
  ]);

  return assessments;
}

module.exports = {
  createAssessment,
  getAssessments,
  getAssessmentById,
  updateAssessment,
  deleteAssessment,
  getMemberAssessmentHistory,
  getMemberProgressComparison,
  getUpcomingAssessments,
};
