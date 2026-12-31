const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const memberService = require('./member.service');
const FitnessAssessment = require('./fitnessAssessment.model');
const ApiError = require('../../utils/ApiError');
const { recordAudit } = require('../../middleware/auth.middleware');

exports.getMembers = asyncHandler(async (req, res) => {
  const { search, status, branch, fromDate, toDate, page, limit, sortBy, sortOrder } = req.query;
  const filters = { search, status, branch, fromDate, toDate };

  if (req.user.role === 'TRAINER') {
    if (!req.user.linkedTrainer) throw new ApiError(403, 'Trainer profile not linked');
    filters.assignedTrainer = req.user.linkedTrainer;
  } else if (req.user.role === 'MEMBER') {
    if (!req.user.linkedMember) throw new ApiError(403, 'Member profile not linked');
    const own = await memberService.getMemberById(req.user.linkedMember);
    return success(res, {
      data: [own],
      meta: { page: 1, limit: 1, total: 1, pages: 1 },
      message: 'Member profile retrieved successfully',
    });
  }

  const result = await memberService.getMembers(filters, { page, limit, sortBy, sortOrder });
  success(res, { data: result.members, meta: result.pagination, message: 'Members retrieved successfully' });
});

exports.getMemberById = asyncHandler(async (req, res) => {
  if (req.user.role === 'MEMBER' && String(req.user.linkedMember) !== req.params.id) {
    throw new ApiError(403, 'Members can only view their own profile');
  }
  const member = await memberService.getMemberById(req.params.id);
  if (req.user.role === 'TRAINER') {
    const assignedTrainerId = member.assignedTrainer?._id || member.assignedTrainer;
    if (!assignedTrainerId || String(assignedTrainerId) !== String(req.user.linkedTrainer)) {
      throw new ApiError(403, 'Trainers can only view their assigned members');
    }
  }
  success(res, { data: member, message: 'Member retrieved successfully' });
});

  
    
 
     
exports.registerMember = asyncHandler(async (req, res) => {
  const result = await memberService.registerMember(req.body, req.user);
   await recordAudit(req, {
     action: 'REGISTER_MEMBER',
      resourceType: 'Member',
     resourceId: result.member._id,
     details: { memberCode: result.member.memberCode, hasMembership: !!result.membership },
  });
   success(res, {
      data: result,
     message: 'Member registered successfully with login account and billing',
      statusCode: 201,
  });
});

exports.createMember = asyncHandler(async (req, res) => {
  const member = await memberService.createMember(req.body);

  let assessment = null;
  try {
    assessment = await FitnessAssessment.create({
      member: member._id,
      trainer: req.body.assignedTrainer || null,
      date: new Date(),
      type: 'INITIAL',
      measurements: {
        height: req.body.healthMetrics?.heightCm || null,
        weight: req.body.healthMetrics?.weightKg || null,
        bmi: req.body.healthMetrics?.bmi || null,
      },
      fitnessGoals: req.body.fitnessProfile?.fitnessGoals || [],
      currentFitnessLevel: req.body.fitnessProfile?.fitnessLevel || 'BEGINNER',
      trainerNotes: 'Auto-generated initial assessment.',
      nextAssessmentDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
  } catch (error) {
    console.warn('Assessment creation skipped:', error.message);
  }

  let loginCredentials = null;
  try {
    loginCredentials = await memberService.createMemberLogin(member._id, req.body.password);
  } catch (err) {
    console.warn('Member login auto-creation skipped:', err.message);
  }

  await recordAudit(req, {
    action: 'CREATE_MEMBER',
    resourceType: 'Member',
    resourceId: member._id,
    details: { memberCode: member.memberCode },
  });

  success(res, {
    data: {
      member,
      assessment,
      loginCredentials,
    },
    message: 'Member created successfully',
    statusCode: 201,
  });
});

exports.updateMember = asyncHandler(async (req, res) => {
  if (req.user.role === 'MEMBER') {
    if (String(req.user.linkedMember) !== req.params.id) {
      throw new ApiError(403, 'Members can only update their own profile');
    }
    const allowedUpdates = {};
    if (req.body.phone) allowedUpdates.phone = req.body.phone;
    if (req.body.address) allowedUpdates.address = req.body.address;
    if (req.body.emergencyContact) allowedUpdates.emergencyContact = req.body.emergencyContact;
    const member = await memberService.updateMember(req.params.id, allowedUpdates);
    return success(res, { data: member, message: 'Profile updated successfully' });
  }

  const member = await memberService.updateMember(req.params.id, req.body);
  await recordAudit(req, {
    action: 'UPDATE_MEMBER',
    resourceType: 'Member',
    resourceId: member._id,
  });
  success(res, { data: member, message: 'Member updated successfully' });
});

exports.deleteMember = asyncHandler(async (req, res) => {
  const result = await memberService.deleteMember(req.params.id);
  await recordAudit(req, {
    action: 'DEACTIVATE_MEMBER',
    resourceType: 'Member',
    resourceId: req.params.id,
  });
  success(res, { data: result, message: 'Member deactivated successfully' });
});

exports.createMemberLogin = asyncHandler(async (req, res) => {
  const result = await memberService.createMemberLogin(req.params.id, req.body?.password);
  await recordAudit(req, {
    action: 'CREATE_MEMBER_LOGIN',
    resourceType: 'Member',
    resourceId: req.params.id,
  });
  success(res, { data: result, message: 'Member login created successfully', statusCode: 201 });
});

exports.getMemberStats = asyncHandler(async (req, res) => {
  const stats = await memberService.getMemberStats();
  success(res, { data: stats, message: 'Member statistics retrieved successfully' });
});


























