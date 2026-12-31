const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const dashboardService = require('./dashboard.service');
const ApiError = require('../../utils/ApiError');

exports.getAdminDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getAdminDashboard(req.query);
  success(res, { data, message: 'Admin dashboard retrieved successfully' });
});

exports.getTrainerDashboard = asyncHandler(async (req, res) => {
  if (!req.user.linkedTrainer) throw new ApiError(400, 'Trainer profile not linked');
  const data = await dashboardService.getTrainerDashboard(req.user.linkedTrainer);
  success(res, { data, message: 'Trainer dashboard retrieved successfully' });
});

exports.getStaffDashboard = asyncHandler(async (req, res) => {
  if (!req.user.linkedStaff) throw new ApiError(400, 'Staff profile not linked');
  const data = await dashboardService.getStaffDashboard(req.user.linkedStaff);
  success(res, { data, message: 'Staff dashboard retrieved successfully' });
});

exports.getMemberDashboard = asyncHandler(async (req, res) => {
  if (!req.user.linkedMember) throw new ApiError(400, 'Member profile not linked');
  const data = await dashboardService.getMemberDashboard(req.user.linkedMember);
  success(res, { data, message: 'Member dashboard retrieved successfully' });
});
