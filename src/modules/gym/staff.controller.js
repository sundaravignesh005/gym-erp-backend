const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const staffService = require('./staff.service');
const ApiError = require('../../utils/ApiError');
const { recordAudit } = require('../../middleware/auth.middleware');

exports.getStaffList = asyncHandler(async (req, res) => {
  const { search, employmentStatus, department, branch, page, limit } = req.query;
  const result = await staffService.getStaffList(
    { search, employmentStatus, department, branch },
    { page, limit }
  );
  success(res, { data: result.staff, meta: result.pagination, message: 'Staff retrieved successfully' });
});

exports.getStaffById = asyncHandler(async (req, res) => {
  if (req.user.role === 'STAFF' && String(req.user.linkedStaff) !== req.params.id) {
    throw new ApiError(403, 'Access denied to other staff records');
  }
  const staff = await staffService.getStaffById(req.params.id);
  success(res, { data: staff, message: 'Staff retrieved successfully' });
});

exports.createStaff = asyncHandler(async (req, res) => {
  const result = await staffService.createStaff(req.body);
  await recordAudit(req, {
    action: 'CREATE_STAFF',
    resourceType: 'Staff',
    resourceId: result.staff._id,
    details: { employeeCode: result.staff.employeeCode },
  });
  success(res, { data: result, message: 'Staff member created successfully', statusCode: 201 });
});

exports.updateStaff = asyncHandler(async (req, res) => {
  const staff = await staffService.updateStaff(req.params.id, req.body);
  await recordAudit(req, {
    action: 'UPDATE_STAFF',
    resourceType: 'Staff',
    resourceId: staff._id,
  });
  success(res, { data: staff, message: 'Staff member updated successfully' });
});

exports.deactivateStaff = asyncHandler(async (req, res) => {
  const result = await staffService.deactivateStaff(req.params.id);
  await recordAudit(req, {
    action: 'DEACTIVATE_STAFF',
    resourceType: 'Staff',
    resourceId: req.params.id,
  });
  success(res, { data: result, message: 'Staff member deactivated successfully' });
});

exports.createStaffLogin = asyncHandler(async (req, res) => {
  const result = await staffService.createStaffLogin(req.params.id, req.body?.password);
  await recordAudit(req, {
    action: 'CREATE_STAFF_LOGIN',
    resourceType: 'Staff',
    resourceId: req.params.id,
  });
  success(res, { data: result, message: 'Staff login created successfully', statusCode: 201 });
});
