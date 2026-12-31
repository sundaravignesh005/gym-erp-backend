const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const leaveService = require('./leaveRequest.service');
const { recordAudit } = require('../../middleware/auth.middleware');

exports.listLeaves = asyncHandler(async (req, res) => {
  const filters = { ...req.query };
  if (req.user.role === 'STAFF') {
    filters.employeeType = 'STAFF';
    filters.staff = req.user.linkedStaff;
  } else if (req.user.role === 'TRAINER') {
    filters.employeeType = 'TRAINER';
    filters.trainer = req.user.linkedTrainer;
  }
  const leaves = await leaveService.listLeaves(filters);
  success(res, { data: leaves, message: 'Leave requests retrieved successfully' });
});

exports.createLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.createLeave(req.body, req.user);
  await recordAudit(req, {
    action: 'SUBMIT_LEAVE_REQUEST',
    resourceType: 'LeaveRequest',
    resourceId: leave._id,
  });
  success(res, { data: leave, message: 'Leave request submitted successfully', statusCode: 201 });
});

exports.reviewLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.reviewLeave(req.params.id, req.body, req.user);
  await recordAudit(req, {
    action: `LEAVE_${req.body.status}`,
    resourceType: 'LeaveRequest',
    resourceId: leave._id,
  });
  success(res, { data: leave, message: `Leave request ${req.body.status.toLowerCase()}` });
});
