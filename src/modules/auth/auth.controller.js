const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const authService = require('./auth.service');
const { recordAudit } = require('../../middleware/auth.middleware');
const AuditLog = require('./auditLog.model');

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login(email, password);
  await recordAudit(
    { user: result.user, ip: req.ip, headers: req.headers },
    { action: 'LOGIN', resourceType: 'User', resourceId: result.user._id }
  );
  success(res, { data: result, message: 'Login successful' });
});

exports.me = asyncHandler(async (req, res) => {
  const result = await authService.getMe(req.user._id);
  success(res, { data: result, message: 'Profile retrieved successfully' });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const result = await authService.updateOwnProfile(req.user, req.body);
  await recordAudit(req, {
    action: 'UPDATE_OWN_PROFILE',
    resourceType: 'User',
    resourceId: req.user._id,
  });
  success(res, { data: result, message: 'Profile updated successfully' });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const result = await authService.changePassword(req.user._id, currentPassword, newPassword);
  await recordAudit(req, {
    action: 'CHANGE_PASSWORD',
    resourceType: 'User',
    resourceId: req.user._id,
  });
  success(res, { data: result, message: 'Password updated successfully' });
});

exports.listUsers = asyncHandler(async (req, res) => {
  const users = await authService.listUsers(req.query);
  success(res, { data: users, message: 'Users retrieved successfully' });
});

exports.createUser = asyncHandler(async (req, res) => {
  const result = await authService.createUserAccount(req.body);
  await recordAudit(req, {
    action: 'CREATE_USER',
    resourceType: 'User',
    resourceId: result.user._id,
    details: { role: result.user.role, email: result.user.email },
  });
  success(res, { data: result, message: 'User account created successfully', statusCode: 201 });
});

exports.updateUser = asyncHandler(async (req, res) => {
  const result = await authService.updateUserAccount(req.params.id, req.body);
  await recordAudit(req, {
    action: 'UPDATE_USER',
    resourceType: 'User',
    resourceId: result.user._id,
    details: { role: result.user.role, status: result.user.status },
  });
  success(res, { data: result, message: 'User account updated successfully' });
});

exports.getAuditLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
  const logs = await AuditLog.find()
    .populate('actor', 'name email role userCode')
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  success(res, { data: logs, message: 'Audit logs retrieved successfully' });
});
