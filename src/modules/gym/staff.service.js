const Staff = require('./staff.model');
const User = require('../auth/user.model');
const authService = require('../auth/auth.service');
const ApiError = require('../../utils/ApiError');

async function getStaffList(filters = {}, options = {}) {
  const { search, employmentStatus, department, branch } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;

  const query = {};
  if (search) {
    query.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { employeeCode: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { designation: { $regex: search, $options: 'i' } },
    ];
  }
  if (employmentStatus) query.employmentStatus = employmentStatus;
  if (department) query.department = department;
  if (branch) query.branch = branch;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [staff, total] = await Promise.all([
    Staff.find(query)
      .populate('user', 'userCode email role status lastLoginAt')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Staff.countDocuments(query),
  ]);

  return {
    staff,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
}

async function getStaffById(id) {
  const record = await Staff.findById(id)
    .populate('user', 'userCode email role status lastLoginAt')
    .lean();
  if (!record) throw new ApiError(404, 'Staff member not found');
  return record;
}

async function createStaff(data) {
  const existingEmail = await Staff.findOne({ email: data.email?.toLowerCase().trim() });
  if (existingEmail) {
    throw new ApiError(409, 'A staff member with this email already exists');
  }

  const staff = await Staff.create(data);
  let loginCredentials = null;

  if (data.createLogin !== false) {
    const account = await authService.createUserAccount({
      name: `${staff.firstName} ${staff.lastName}`,
      email: staff.email,
      phone: staff.phone,
      password: data.password || undefined,
      role: 'STAFF',
      linkedStaff: staff._id,
      branch: staff.branch,
      mustChangePassword: true,
    });
    staff.user = account.user._id;
    await staff.save();
    loginCredentials = {
      email: account.user.email,
      temporaryPassword: account.generatedPassword || '(custom password set)',
    };
  }

  return {
    staff: await getStaffById(staff._id),
    loginCredentials,
  };
}

async function updateStaff(id, data) {
  const staff = await Staff.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!staff) throw new ApiError(404, 'Staff member not found');

  if (staff.user) {
    const userUpdates = {};
    if (data.firstName || data.lastName) {
      userUpdates.name = `${staff.firstName} ${staff.lastName}`;
    }
    if (data.phone) userUpdates.phone = staff.phone;
    if (data.employmentStatus) {
      userUpdates.status = data.employmentStatus === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';
    }
    if (Object.keys(userUpdates).length > 0) {
      await User.findByIdAndUpdate(staff.user, userUpdates);
    }
  }

  return getStaffById(staff._id);
}

async function deactivateStaff(id) {
  const staff = await Staff.findById(id);
  if (!staff) throw new ApiError(404, 'Staff member not found');
  staff.employmentStatus = 'INACTIVE';
  await staff.save();
  if (staff.user) {
    await User.findByIdAndUpdate(staff.user, { status: 'INACTIVE' });
  }
  return { deactivated: true };
}

async function createStaffLogin(id, customPassword) {
  const staff = await Staff.findById(id);
  if (!staff) throw new ApiError(404, 'Staff member not found');
  if (staff.user) {
    const existing = await User.findById(staff.user);
    if (existing) {
      throw new ApiError(409, 'Login account already exists for this staff member');
    }
  }

  const account = await authService.createUserAccount({
    name: `${staff.firstName} ${staff.lastName}`,
    email: staff.email,
    phone: staff.phone,
    password: customPassword || undefined,
    role: 'STAFF',
    linkedStaff: staff._id,
    branch: staff.branch,
    mustChangePassword: true,
  });

  staff.user = account.user._id;
  await staff.save();

  return {
    user: account.user,
    temporaryPassword: account.generatedPassword || '(custom password set)',
  };
}

module.exports = {
  getStaffList,
  getStaffById,
  createStaff,
  updateStaff,
  deactivateStaff,
  createStaffLogin,
};
