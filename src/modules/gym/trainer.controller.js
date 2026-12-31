const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const trainerService = require('./trainer.service');
const ApiError = require('../../utils/ApiError');
const { recordAudit } = require('../../middleware/auth.middleware');

exports.getTrainers = asyncHandler(async (req, res) => {
  const { search, status, branch, page, limit, sortBy, sortOrder } = req.query;
  const result = await trainerService.getTrainers(
    { search, status, branch },
    { page, limit, sortBy, sortOrder }
  );
  success(res, { data: result.trainers, meta: result.pagination, message: 'Trainers retrieved successfully' });
});

exports.getTrainerById = asyncHandler(async (req, res) => {
  if (req.user.role === 'TRAINER' && String(req.user.linkedTrainer) !== req.params.id) {
    throw new ApiError(403, 'Access denied to other trainers\' private details');
  }
  const trainer = await trainerService.getTrainerById(req.params.id);
  success(res, { data: trainer, message: 'Trainer retrieved successfully' });
});

exports.createTrainer = asyncHandler(async (req, res) => {
  const result = await trainerService.createTrainer(req.body);
  await recordAudit(req, {
    action: 'CREATE_TRAINER',
    resourceType: 'Trainer',
    resourceId: result._id,
    details: { trainerCode: result.trainerCode },
  });
  success(res, { data: result, message: 'Trainer created successfully', statusCode: 201 });
});

exports.updateTrainer = asyncHandler(async (req, res) => {
  if (req.user.role === 'TRAINER' && String(req.user.linkedTrainer) !== req.params.id) {
    throw new ApiError(403, 'Access denied to update other trainers');
  }
  const updates = req.user.role === 'TRAINER'
    ? {
        phone: req.body.phone,
        address: req.body.address,
        availability: req.body.availability,
        qualification: req.body.qualification,
      }
    : req.body;
  const trainer = await trainerService.updateTrainer(req.params.id, updates);
  await recordAudit(req, {
    action: 'UPDATE_TRAINER',
    resourceType: 'Trainer',
    resourceId: trainer._id,
  });
  success(res, { data: trainer, message: 'Trainer updated successfully' });
});

exports.deleteTrainer = asyncHandler(async (req, res) => {
  const result = await trainerService.deleteTrainer(req.params.id);
  await recordAudit(req, {
    action: 'DEACTIVATE_TRAINER',
    resourceType: 'Trainer',
    resourceId: req.params.id,
  });
  success(res, { data: result, message: 'Trainer deactivated successfully' });
});

exports.createTrainerLogin = asyncHandler(async (req, res) => {
  const result = await trainerService.createTrainerLogin(req.params.id, req.body?.password);
  await recordAudit(req, {
    action: 'CREATE_TRAINER_LOGIN',
    resourceType: 'Trainer',
    resourceId: req.params.id,
  });
  success(res, { data: result, message: 'Trainer login created successfully', statusCode: 201 });
});

exports.getMyMembers = asyncHandler(async (req, res) => {
  if (!req.user.linkedTrainer) throw new ApiError(400, 'Trainer profile not linked');
  const members = await trainerService.getMyAssignedMembers(req.user.linkedTrainer);
  success(res, { data: members, message: 'Assigned members retrieved successfully' });
});

exports.getMySchedule = asyncHandler(async (req, res) => {
  if (!req.user.linkedTrainer) throw new ApiError(400, 'Trainer profile not linked');
  const schedule = await trainerService.getMyScheduleAndSessions(req.user.linkedTrainer);
  success(res, { data: schedule, message: 'Trainer schedule retrieved successfully' });
});

exports.getMyAssignedTrainer = asyncHandler(async (req, res) => {
  if (!req.user.linkedMember) throw new ApiError(400, 'Member profile not linked');
  const trainer = await trainerService.getMemberAssignedTrainer(req.user.linkedMember);
  success(res, { data: trainer, message: 'Assigned trainer retrieved successfully' });
});
