const PTPackage = require('./ptPackage.model');
const ApiError = require('../../utils/ApiError');

/**
 * Create PT Package
 */
async function createPTPackage(data) {
  const ptPackage = new PTPackage(data);
  await ptPackage.save();
  return ptPackage.populate('member trainer');
}

/**
 * Get PT packages with filters
 */
async function getPTPackages(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    member,
    trainer,
    status,
  } = options;

  const query = { ...filters };

  if (member) query.member = member;
  if (trainer) query.trainer = trainer;
  if (status) query.status = status;

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const packages = await PTPackage.find(query)
    .populate('member', 'firstName lastName memberCode email phone')
    .populate('trainer', 'firstName lastName trainerCode email phone')
    .populate('sessions.booking')
    .sort(sort)
    .skip(skip)
    .limit(parseInt(limit));

  const total = await PTPackage.countDocuments(query);

  return {
    packages,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get PT package by ID
 */
async function getPTPackageById(packageId) {
  const ptPackage = await PTPackage.findById(packageId)
    .populate('member', 'firstName lastName memberCode email phone')
    .populate('trainer', 'firstName lastName trainerCode email phone')
    .populate({
      path: 'sessions.booking',
      populate: { path: 'trainer', select: 'firstName lastName' },
    });

  if (!ptPackage) {
    throw new ApiError(404, 'PT Package not found');
  }

  return ptPackage;
}

/**
 * Update PT package
 */
async function updatePTPackage(packageId, updateData) {
  const ptPackage = await PTPackage.findById(packageId);

  if (!ptPackage) {
    throw new ApiError(404, 'PT Package not found');
  }

  Object.assign(ptPackage, updateData);
  await ptPackage.save();

  return ptPackage.populate('member trainer');
}

/**
 * Add session to PT package
 */
async function addSession(packageId, sessionData) {
  const ptPackage = await PTPackage.findById(packageId);

  if (!ptPackage) {
    throw new ApiError(404, 'PT Package not found');
  }

  if (ptPackage.status === 'EXHAUSTED') {
    throw new ApiError(400, 'PT Package has no remaining sessions');
  }

  if (ptPackage.status === 'EXPIRED') {
    throw new ApiError(400, 'PT Package has expired');
  }

  if (ptPackage.status === 'CANCELLED') {
    throw new ApiError(400, 'PT Package is cancelled');
  }

  // Add session
  ptPackage.sessions.push(sessionData);

  // Update completed sessions if status is COMPLETED
  if (sessionData.status === 'COMPLETED') {
    ptPackage.completedSessions += 1;
  }

  await ptPackage.save();

  return ptPackage.populate('member trainer sessions.booking');
}

/**
 * Update session status
 */
async function updateSessionStatus(packageId, sessionIndex, status) {
  const ptPackage = await PTPackage.findById(packageId);

  if (!ptPackage) {
    throw new ApiError(404, 'PT Package not found');
  }

  if (!ptPackage.sessions[sessionIndex]) {
    throw new ApiError(404, 'Session not found');
  }

  const oldStatus = ptPackage.sessions[sessionIndex].status;
  ptPackage.sessions[sessionIndex].status = status;

  // Update completed sessions count
  if (oldStatus !== 'COMPLETED' && status === 'COMPLETED') {
    ptPackage.completedSessions += 1;
  } else if (oldStatus === 'COMPLETED' && status !== 'COMPLETED') {
    ptPackage.completedSessions -= 1;
  }

  await ptPackage.save();

  return ptPackage.populate('member trainer sessions.booking');
}

/**
 * Cancel PT package
 */
async function cancelPTPackage(packageId, reason) {
  const ptPackage = await PTPackage.findById(packageId);

  if (!ptPackage) {
    throw new ApiError(404, 'PT Package not found');
  }

  if (ptPackage.status === 'CANCELLED') {
    throw new ApiError(400, 'PT Package is already cancelled');
  }

  ptPackage.status = 'CANCELLED';
  await ptPackage.save();

  return ptPackage.populate('member trainer');
}

/**
 * Get expiring packages (within next 7 days)
 */
async function getExpiringPackages(daysAhead = 7) {
  const today = new Date();
  const futureDate = new Date();
  futureDate.setDate(today.getDate() + daysAhead);

  const packages = await PTPackage.find({
    status: 'ACTIVE',
    expiryDate: { $gte: today, $lte: futureDate },
  })
    .populate('member', 'firstName lastName memberCode email phone')
    .populate('trainer', 'firstName lastName trainerCode')
    .sort({ expiryDate: 1 });

  return packages;
}

/**
 * Get member's active PT packages
 */
async function getMemberActivePackages(memberId) {
  const packages = await PTPackage.find({
    member: memberId,
    status: 'ACTIVE',
  })
    .populate('trainer', 'firstName lastName trainerCode email phone')
    .sort({ expiryDate: 1 });

  return packages;
}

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
