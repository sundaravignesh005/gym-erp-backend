const ptPackageService = require('./ptPackage.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   POST /api/v1/gym/pt-packages
 * @desc    Create PT package
 * @access  Private (Admin/Trainer)
 */
const createPTPackage = asyncHandler(async (req, res) => {
  const ptPackage = await ptPackageService.createPTPackage(req.body);
  success(res, {
    data: ptPackage,
    message: 'PT Package created successfully',
    statusCode: 201,
  });
});

/**
 * @route   GET /api/v1/gym/pt-packages
 * @desc    Get all PT packages
 * @access  Private
 */
const getPTPackages = asyncHandler(async (req, res) => {
  const result = await ptPackageService.getPTPackages({}, req.query);
  success(res, {
    data: result.packages,
    message: 'PT Packages retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * @route   GET /api/v1/gym/pt-packages/:id
 * @desc    Get PT package by ID
 * @access  Private
 */
const getPTPackageById = asyncHandler(async (req, res) => {
  const ptPackage = await ptPackageService.getPTPackageById(req.params.id);
  success(res, {
    data: ptPackage,
    message: 'PT Package retrieved successfully',
  });
});

/**
 * @route   PUT /api/v1/gym/pt-packages/:id
 * @desc    Update PT package
 * @access  Private (Admin/Trainer)
 */
const updatePTPackage = asyncHandler(async (req, res) => {
  const ptPackage = await ptPackageService.updatePTPackage(
    req.params.id,
    req.body
  );
  success(res, {
    data: ptPackage,
    message: 'PT Package updated successfully',
  });
});

/**
 * @route   POST /api/v1/gym/pt-packages/:id/sessions
 * @desc    Add session to PT package
 * @access  Private (Trainer/Admin)
 */
const addSession = asyncHandler(async (req, res) => {
  const ptPackage = await ptPackageService.addSession(
    req.params.id,
    req.body
  );
  success(res, {
    data: ptPackage,
    message: 'Session added to PT Package',
  });
});

/**
 * @route   PATCH /api/v1/gym/pt-packages/:id/sessions/:sessionIndex
 * @desc    Update session status
 * @access  Private (Trainer/Admin)
 */
const updateSessionStatus = asyncHandler(async (req, res) => {
  const ptPackage = await ptPackageService.updateSessionStatus(
    req.params.id,
    parseInt(req.params.sessionIndex),
    req.body.status
  );
  success(res, {
    data: ptPackage,
    message: 'Session status updated',
  });
});

/**
 * @route   PATCH /api/v1/gym/pt-packages/:id/cancel
 * @desc    Cancel PT package
 * @access  Private (Admin)
 */
const cancelPTPackage = asyncHandler(async (req, res) => {
  const ptPackage = await ptPackageService.cancelPTPackage(
    req.params.id,
    req.body.reason
  );
  success(res, {
    data: ptPackage,
    message: 'PT Package cancelled',
  });
});

/**
 * @route   GET /api/v1/gym/pt-packages/expiring
 * @desc    Get expiring PT packages
 * @access  Private (Admin/Trainer)
 */
const getExpiringPackages = asyncHandler(async (req, res) => {
  const daysAhead = req.query.days || 7;
  const packages = await ptPackageService.getExpiringPackages(
    parseInt(daysAhead)
  );
  success(res, {
    data: packages,
    message: 'Expiring PT Packages retrieved',
  });
});

/**
 * @route   GET /api/v1/gym/pt-packages/member/:memberId/active
 * @desc    Get member's active PT packages
 * @access  Private
 */
const getMemberActivePackages = asyncHandler(async (req, res) => {
  const packages = await ptPackageService.getMemberActivePackages(
    req.params.memberId
  );
  success(res, {
    data: packages,
    message: 'Active PT Packages retrieved',
  });
});

module.exports = {
  createPTPackage,
  getPTPackages,
  getPTPackageById,
  updatePTPackage,
  addSession,
  updateSessionStatus,
  cancelPTPackage,
  getExpiringPackages,
  getMemberActivePackages,
};
