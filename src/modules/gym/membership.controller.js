const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const membershipService = require('./membership.service');
const ApiError = require('../../utils/ApiError');
const { recordAudit } = require('../../middleware/auth.middleware');

exports.getMemberships = asyncHandler(async (req, res) => {
  const { search, status, member, fromDate, toDate, page, limit, sortBy, sortOrder } = req.query;
  const filters = { search, status, member, fromDate, toDate };
  if (req.user.role === 'MEMBER') {
    if (!req.user.linkedMember) throw new ApiError(403, 'Member profile not linked');
    filters.member = req.user.linkedMember;
  }
  const result = await membershipService.getMemberships(filters, { page, limit, sortBy, sortOrder });
  success(res, { data: result.memberships, meta: result.pagination, message: 'Memberships retrieved successfully' });
});

exports.getMembershipById = asyncHandler(async (req, res) => {
  const membership = await membershipService.getMembershipById(req.params.id);
  const memberId = membership.member?._id || membership.member;
  if (req.user.role === 'MEMBER' && String(req.user.linkedMember) !== String(memberId)) {
    throw new ApiError(403, 'Members can only view their own memberships');
  }
  success(res, { data: membership, message: 'Membership retrieved successfully' });
});

exports.createMembership = asyncHandler(async (req, res) => {
  const membership = await membershipService.createMembership(req.body, req.user);
  await recordAudit(req, {
    action: 'CREATE_MEMBERSHIP',
    resourceType: 'Membership',
    resourceId: membership._id,
    details: { membershipNumber: membership.membershipNumber },
  });
  success(res, { data: membership, message: 'Membership created successfully', statusCode: 201 });
});

exports.updateMembership = asyncHandler(async (req, res) => {
  const membership = await membershipService.updateMembership(req.params.id, req.body);
  await recordAudit(req, {
    action: 'UPDATE_MEMBERSHIP',
    resourceType: 'Membership',
    resourceId: membership._id,
    details: { status: membership.status },
  });
  success(res, { data: membership, message: 'Membership updated successfully' });
});

exports.freezeMembership = asyncHandler(async (req, res) => {
  const membership = await membershipService.freezeMembership(req.params.id, req.body?.reason);
  success(res, { data: membership, message: 'Membership frozen successfully' });
});

exports.unfreezeMembership = asyncHandler(async (req, res) => {
  const membership = await membershipService.unfreezeMembership(req.params.id);
  success(res, { data: membership, message: 'Membership unfrozen successfully' });
});

exports.renewMembership = asyncHandler(async (req, res) => {
  const membership = await membershipService.renewMembership(req.params.id, req.body, req.user);
  await recordAudit(req, {
    action: 'RENEW_MEMBERSHIP',
    resourceType: 'Membership',
    resourceId: membership._id,
    details: { membershipNumber: membership.membershipNumber },
  });
  success(res, { data: membership, message: 'Membership renewed successfully' });
});

exports.sendExpiryNotifications = asyncHandler(async (req, res) => {
  const days = parseInt(req.body?.days, 10) || 7;
  const result = await membershipService.sendExpiryNotifications(days);
  success(res, { data: result, message: `Sent ${result.sentCount} expiry notification(s)` });
});

exports.getMembershipStats = asyncHandler(async (req, res) => {
  const stats = await membershipService.getMembershipStats();
  success(res, { data: stats, message: 'Membership statistics retrieved successfully' });
});
