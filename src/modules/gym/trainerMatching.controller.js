const trainerMatchingService = require('./trainerMatching.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   GET /api/v1/gym/trainers/recommend/:memberId
 * @desc    Get recommended trainers for a member with matching scores
 * @access  Private (Admin/Manager)
 */
const recommendTrainers = asyncHandler(async (req, res) => {
  const result = await trainerMatchingService.recommendTrainersForMember(req.params.memberId);
  success(res, { data: result, message: 'Trainer recommendations generated successfully' });
});

/**
 * @route   POST /api/v1/gym/trainers/assign
 * @desc    Assign trainer to member
 * @access  Private (Admin/Manager)
 */
const assignTrainer = asyncHandler(async (req, res) => {
  const { memberId, trainerId, reason, notes } = req.body;

  const assignment = await trainerMatchingService.assignTrainerToMember(memberId, trainerId, {
    reason,
    notes,
    assignedBy: req.user?._id,
  });

  success(res, { data: assignment, message: 'Trainer assigned successfully' });
});

/**
 * @route   GET /api/v1/gym/members/:memberId/assignment-history
 * @desc    Get trainer assignment history for a member
 * @access  Private
 */
const getAssignmentHistory = asyncHandler(async (req, res) => {
  const history = await trainerMatchingService.getAssignmentHistory(req.params.memberId);
  success(res, { data: history, message: 'Assignment history retrieved successfully' });
});

/**
 * @route   GET /api/v1/gym/trainers/:trainerId/assignments
 * @desc    Get current member assignments for a trainer
 * @access  Private (Trainer/Admin)
 */
const getTrainerAssignments = asyncHandler(async (req, res) => {
  const assignments = await trainerMatchingService.getTrainerAssignments(req.params.trainerId);
  success(res, { data: assignments, message: 'Trainer assignments retrieved successfully' });
});

module.exports = {
  recommendTrainers,
  assignTrainer,
  getAssignmentHistory,
  getTrainerAssignments,
};
