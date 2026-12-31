const Trainer = require('./trainer.model');
const Member = require('./member.model');
const Booking = require('./booking.model');
const WorkoutSchedule = require('./workoutSchedule.model');
const WorkoutSession = require('./workoutSession.model');
const User = require('../auth/user.model');
const authService = require('../auth/auth.service');
const ApiError = require('../../utils/ApiError');

function normalizeTrainerPayload(data) {
  const payload = { ...data };
  if (typeof payload.specialization === 'string') {
    payload.specialization = payload.specialization
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof payload.certifications === 'string') {
    payload.certifications = payload.certifications
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (payload.salary !== undefined && payload.basicSalary === undefined) {
    payload.basicSalary = Number(payload.salary) || 0;
  }
  if (payload.basicSalary !== undefined && payload.salary === undefined) {
    payload.salary = (Number(payload.basicSalary) || 0) + (Number(payload.allowances) || 0);
  }
  return payload;
}

async function getTrainers(filters = {}, options = {}) {
  const { search, status, branch } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;

  const query = {};
  if (search) {
    query.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { trainerCode: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { specialization: { $regex: search, $options: 'i' } },
    ];
  }
  if (status) query.status = status;
  if (branch) query.branch = branch;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [trainers, total] = await Promise.all([
    Trainer.find(query)
      .populate('user', 'userCode email role status lastLoginAt')
      .populate('currentMemberCount')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean({ virtuals: true }),
    Trainer.countDocuments(query),
  ]);

  return {
    trainers,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
}

async function getTrainerById(id) {
  const trainer = await Trainer.findById(id)
    .populate('user', 'userCode email role status lastLoginAt')
    .populate('currentMemberCount')
    .lean({ virtuals: true });
  if (!trainer) throw new ApiError(404, 'Trainer not found');
  return trainer;
}

async function createTrainer(data) {
  const payload = normalizeTrainerPayload(data);
  const existingEmail = await Trainer.findOne({ email: payload.email?.toLowerCase().trim() });
  if (existingEmail) {
    throw new ApiError(409, 'A trainer with this email already exists');
  }

  const trainer = new Trainer(payload);
  await trainer.save();

  let loginCredentials = null;
  if (data.createLogin !== false) {
    const account = await authService.createUserAccount({
      name: `${trainer.firstName} ${trainer.lastName}`,
      email: trainer.email,
      phone: trainer.phone,
      password: data.password || undefined,
      role: 'TRAINER',
      linkedTrainer: trainer._id,
      branch: trainer.branch,
      mustChangePassword: true,
    });
    trainer.user = account.user._id;
    await trainer.save();
    loginCredentials = {
      email: account.user.email,
      temporaryPassword: account.generatedPassword || '(custom password set)',
    };
  }

  const saved = await getTrainerById(trainer._id);
  return { ...saved, trainer: saved, loginCredentials };
}

async function updateTrainer(id, data) {
  const payload = normalizeTrainerPayload(data);
  const trainer = await Trainer.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
  if (!trainer) throw new ApiError(404, 'Trainer not found');

  if (trainer.user) {
    const userUpdates = {};
    if (data.firstName || data.lastName) {
      userUpdates.name = `${trainer.firstName} ${trainer.lastName}`;
    }
    if (data.phone) userUpdates.phone = trainer.phone;
    if (data.status) {
      userUpdates.status = data.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
    }
    if (Object.keys(userUpdates).length > 0) {
      await User.findByIdAndUpdate(trainer.user, userUpdates);
    }
  }

  return getTrainerById(trainer._id);
}

async function deleteTrainer(id) {
  const trainer = await Trainer.findById(id);
  if (!trainer) throw new ApiError(404, 'Trainer not found');

  trainer.status = 'INACTIVE';
  await trainer.save();
  if (trainer.user) {
    await User.findByIdAndUpdate(trainer.user, { status: 'INACTIVE' });
  }
  return { deleted: true };
}

async function createTrainerLogin(id, customPassword) {
  const trainer = await Trainer.findById(id);
  if (!trainer) throw new ApiError(404, 'Trainer not found');
  if (trainer.user) {
    const existing = await User.findById(trainer.user);
    if (existing) {
      throw new ApiError(409, 'Login account already exists for this trainer');
    }
  }

  const account = await authService.createUserAccount({
    name: `${trainer.firstName} ${trainer.lastName}`,
    email: trainer.email,
    phone: trainer.phone,
    password: customPassword || undefined,
    role: 'TRAINER',
    linkedTrainer: trainer._id,
    branch: trainer.branch,
    mustChangePassword: true,
  });

  trainer.user = account.user._id;
  await trainer.save();

  return {
    user: account.user,
    temporaryPassword: account.generatedPassword || '(custom password set)',
  };
}

async function getMyAssignedMembers(trainerId) {
  return Member.find({ assignedTrainer: trainerId })
    .select('memberCode firstName lastName email phone gender status joiningDate fitnessProfile healthMetrics')
    .sort({ firstName: 1 })
    .lean({ virtuals: true });
}

async function getMyScheduleAndSessions(trainerId) {
  const [bookings, schedules, sessions] = await Promise.all([
    Booking.find({ trainer: trainerId })
      .populate('member', 'memberCode firstName lastName phone')
      .sort({ date: -1, startTime: 1 })
      .limit(100)
      .lean(),
    WorkoutSchedule.find({ trainer: trainerId })
      .sort({ scheduledDate: -1 })
      .limit(100)
      .lean(),
    WorkoutSession.find({ trainer: trainerId })
      .populate('member', 'memberCode firstName lastName')
      .sort({ date: -1 })
      .limit(100)
      .lean(),
  ]);
  return { bookings, schedules, sessions };
}

async function getMemberAssignedTrainer(memberId) {
  const member = await Member.findById(memberId)
    .populate('assignedTrainer', 'trainerCode firstName lastName email phone specialization certifications experience availability qualification status')
    .lean();
  if (!member) throw new ApiError(404, 'Member not found');
  return member.assignedTrainer || null;
}

module.exports = {
  getTrainers,
  getTrainerById,
  createTrainer,
  updateTrainer,
  deleteTrainer,
  createTrainerLogin,
  getMyAssignedMembers,
  getMyScheduleAndSessions,
  getMemberAssignedTrainer,
};
