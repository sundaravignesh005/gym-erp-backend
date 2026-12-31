const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const User = require('./user.model');
const Member = require('../gym/member.model');
const Trainer = require('../gym/trainer.model');
const Staff = require('../gym/staff.model');

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function generateSecurePassword(length = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

async function getProfileForUser(user) {
  if (!user) return null;
  if (user.role === 'MEMBER' && user.linkedMember) {
    return Member.findById(user.linkedMember)
      .populate('assignedTrainer', 'trainerCode firstName lastName email phone specialization experience')
      .lean();
  }
  if (user.role === 'TRAINER' && user.linkedTrainer) {
    return Trainer.findById(user.linkedTrainer).lean();
  }
  if (user.role === 'STAFF' && user.linkedStaff) {
    return Staff.findById(user.linkedStaff).lean();
  }
  return null;
}

function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete obj.passwordHash;
  return obj;
}

async function login(email, password) {
  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required');
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (user.status !== 'ACTIVE') {
    throw new ApiError(403, `Account is ${user.status.toLowerCase()}. Please contact administrator.`);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);
  const profile = await getProfileForUser(user);

  return {
    token,
    user: sanitizeUser(user),
    profile,
  };
}

async function getMe(userId) {
  const user = await User.findById(userId).lean();
  if (!user) throw new ApiError(404, 'User not found');
  const profile = await getProfileForUser(user);
  return { user: sanitizeUser(user), profile };
}

async function updateOwnProfile(user, payload) {
  const allowedUserUpdates = {};
  if (payload.name) allowedUserUpdates.name = String(payload.name).trim();
  if (payload.phone) allowedUserUpdates.phone = String(payload.phone).trim();

  const updatedUser = await User.findByIdAndUpdate(user._id, allowedUserUpdates, {
    new: true,
    runValidators: true,
  }).lean();

  if (user.role === 'MEMBER' && user.linkedMember) {
    const memberUpdates = {};
    if (payload.phone) memberUpdates.phone = payload.phone;
    if (payload.address) memberUpdates.address = payload.address;
    if (payload.emergencyContact) memberUpdates.emergencyContact = payload.emergencyContact;
    if (Object.keys(memberUpdates).length > 0) {
      await Member.findByIdAndUpdate(user.linkedMember, memberUpdates, { runValidators: true });
    }
  } else if (user.role === 'TRAINER' && user.linkedTrainer) {
    const trainerUpdates = {};
    if (payload.phone) trainerUpdates.phone = payload.phone;
    if (payload.address) trainerUpdates.address = payload.address;
    if (payload.availability) trainerUpdates.availability = payload.availability;
    if (payload.qualification) trainerUpdates.qualification = payload.qualification;
    if (Object.keys(trainerUpdates).length > 0) {
      await Trainer.findByIdAndUpdate(user.linkedTrainer, trainerUpdates, { runValidators: true });
    }
  } else if (user.role === 'STAFF' && user.linkedStaff) {
    const staffUpdates = {};
    if (payload.phone) staffUpdates.phone = payload.phone;
    if (payload.address) staffUpdates.address = payload.address;
    if (Object.keys(staffUpdates).length > 0) {
      await Staff.findByIdAndUpdate(user.linkedStaff, staffUpdates, { runValidators: true });
    }
  }

  const profile = await getProfileForUser(updatedUser);
  return { user: sanitizeUser(updatedUser), profile };
}

async function changePassword(userId, currentPassword, newPassword) {
  if (!currentPassword || !newPassword) {
    throw new ApiError(400, 'Current password and new password are required');
  }
  if (newPassword.length < 6) {
    throw new ApiError(400, 'New password must be at least 6 characters');
  }

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new ApiError(404, 'User not found');

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.mustChangePassword = false;
  await user.save();

  return { changed: true };
}

async function createUserAccount({ name, email, phone, password, role, linkedMember, linkedTrainer, linkedStaff, branch, mustChangePassword = false }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, `A login account already exists for ${normalizedEmail}`);
  }

  const plainPassword = password || generateSecurePassword(10);
  const passwordHash = await User.hashPassword(plainPassword);

  const user = await User.create({
    name,
    email: normalizedEmail,
    phone,
    passwordHash,
    role,
    linkedMember,
    linkedTrainer,
    linkedStaff,
    branch: branch || 'Main Branch',
    mustChangePassword,
  });

  return {
    user: sanitizeUser(user),
    generatedPassword: password ? undefined : plainPassword,
  };
}

async function listUsers(filters = {}) {
  const query = {};
  if (filters.role) query.role = filters.role;
  if (filters.status) query.status = filters.status;
  if (filters.search) {
    query.$or = [
      { name: { $regex: filters.search, $options: 'i' } },
      { email: { $regex: filters.search, $options: 'i' } },
      { userCode: { $regex: filters.search, $options: 'i' } },
    ];
  }

  return User.find(query)
    .populate('linkedMember', 'memberCode firstName lastName status')
    .populate('linkedTrainer', 'trainerCode firstName lastName status')
    .populate('linkedStaff', 'employeeCode firstName lastName designation employmentStatus')
    .sort({ createdAt: -1 })
    .lean();
}

async function updateUserAccount(id, updates) {
  const user = await User.findById(id);
  if (!user) throw new ApiError(404, 'User not found');

  if (updates.name !== undefined) user.name = updates.name;
  if (updates.phone !== undefined) user.phone = updates.phone;
  if (updates.role !== undefined) user.role = updates.role;
  if (updates.status !== undefined) user.status = updates.status;
  if (updates.branch !== undefined) user.branch = updates.branch;

  let generatedPassword;
  if (updates.resetPassword) {
    const newPass = typeof updates.resetPassword === 'string' && updates.resetPassword.length >= 6
      ? updates.resetPassword
      : generateSecurePassword(10);
    user.passwordHash = await User.hashPassword(newPass);
    user.mustChangePassword = true;
    generatedPassword = newPass;
  }

  await user.save();
  return { user: sanitizeUser(user), generatedPassword };
}

module.exports = {
  signToken,
  generateSecurePassword,
  getProfileForUser,
  sanitizeUser,
  login,
  getMe,
  updateOwnProfile,
  changePassword,
  createUserAccount,
  listUsers,
  updateUserAccount,
};
