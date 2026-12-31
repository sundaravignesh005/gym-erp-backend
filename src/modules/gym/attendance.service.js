const Attendance = require('./attendance.model');
const Member = require('./member.model');
const Trainer = require('./trainer.model');
const Staff = require('./staff.model');
const ApiError = require('../../utils/ApiError');

async function getAttendances(filters = {}, options = {}) {
  const { entityType, member, trainer, staff, fromDate, toDate, date } = filters;
  const { page = 1, limit = 50, sortBy = 'date', sortOrder = 'desc' } = options;

  const query = {};
  if (entityType) {
    if (entityType === 'MEMBER') {
      query.$or = [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }];
    } else {
      query.entityType = entityType;
    }
  }
  if (member) query.member = member;
  if (trainer) query.trainer = trainer;
  if (staff) query.staff = staff;

  if (date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    query.date = { $gte: start, $lt: end };
  } else if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      query.date.$lte = end;
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1, checkInTime: -1 };

  const [attendances, total] = await Promise.all([
    Attendance.find(query)
      .populate('member', 'memberCode firstName lastName phone')
      .populate('trainer', 'trainerCode firstName lastName phone')
      .populate('staff', 'employeeCode firstName lastName designation department')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Attendance.countDocuments(query),
  ]);

  return {
    attendances,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
}

async function checkIn(data, actorUser) {
  const entityType = data.entityType || 'MEMBER';
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const existingQuery = {
    date: { $gte: today },
    checkOutTime: null,
  };

  if (entityType === 'MEMBER') {
    if (!data.member) throw new ApiError(400, 'Member is required');
    const member = await Member.findById(data.member);
    if (!member) throw new ApiError(404, 'Member not found');

    if (actorUser?.role === 'TRAINER') {
      if (String(member.assignedTrainer) !== String(actorUser.linkedTrainer)) {
        throw new ApiError(403, 'Trainers can only record attendance for assigned members');
      }
    }

    existingQuery.member = data.member;
    existingQuery.$or = [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }];
  } else if (entityType === 'TRAINER') {
    if (!data.trainer) throw new ApiError(400, 'Trainer is required');
    const trainer = await Trainer.findById(data.trainer);
    if (!trainer) throw new ApiError(404, 'Trainer not found');
    existingQuery.entityType = 'TRAINER';
    existingQuery.trainer = data.trainer;
  } else if (entityType === 'STAFF') {
    if (!data.staff) throw new ApiError(400, 'Staff member is required');
    const staff = await Staff.findById(data.staff);
    if (!staff) throw new ApiError(404, 'Staff member not found');
    existingQuery.entityType = 'STAFF';
    existingQuery.staff = data.staff;
  }

  const existing = await Attendance.findOne(existingQuery);
  if (existing) {
    throw new ApiError(400, `${entityType.charAt(0) + entityType.slice(1).toLowerCase()} is already checked in`);
  }

  const now = new Date();
  let status = data.status || 'PRESENT';
  if ((entityType === 'STAFF' || entityType === 'TRAINER') && !data.status) {
    const minutes = now.getHours() * 60 + now.getMinutes();
    if (minutes > 9 * 60 + 30) {
      status = 'LATE';
    }
  }

  const attendance = await Attendance.create({
    entityType,
    member: entityType === 'MEMBER' ? data.member : undefined,
    trainer: entityType === 'TRAINER' ? data.trainer : undefined,
    staff: entityType === 'STAFF' ? data.staff : undefined,
    date: data.date ? new Date(data.date) : now,
    checkInTime: data.checkInTime ? new Date(data.checkInTime) : now,
    status,
    sessionType: data.sessionType,
    markedBy: actorUser?._id,
    notes: data.notes,
  });

  // Send WhatsApp attendance notification for members
  if (entityType === 'MEMBER' && data.member) {
    try {
      const whatsappService = require('./whatsappNotification.service');
      await whatsappService.sendAttendanceMessage(data.member, attendance.date);
    } catch (err) {
      console.warn('[checkIn] WhatsApp attendance notification failed:', err.message);
    }
  }

  return Attendance.findById(attendance._id)
    .populate('member', 'memberCode firstName lastName phone')
    .populate('trainer', 'trainerCode firstName lastName phone')
    .populate('staff', 'employeeCode firstName lastName designation')
    .lean();
}

async function checkOut(id, actorUser) {
  const attendance = await Attendance.findById(id);
  if (!attendance) throw new ApiError(404, 'Attendance record not found');

  if (actorUser?.role === 'STAFF' && attendance.entityType === 'STAFF') {
    if (String(attendance.staff) !== String(actorUser.linkedStaff)) {
      throw new ApiError(403, 'Staff can only check out their own attendance');
    }
  } else if (actorUser?.role === 'TRAINER') {
    if (attendance.entityType === 'TRAINER' && String(attendance.trainer) !== String(actorUser.linkedTrainer)) {
      throw new ApiError(403, 'Trainers can only check out their own attendance');
    }
    if (attendance.entityType === 'MEMBER' || !attendance.entityType) {
      const member = await Member.findById(attendance.member);
      if (!member || String(member.assignedTrainer) !== String(actorUser.linkedTrainer)) {
        throw new ApiError(403, 'Trainers can only check out assigned members');
      }
    }
  }

  if (attendance.checkOutTime) {
    throw new ApiError(400, 'Already checked out');
  }

  attendance.checkOutTime = new Date();
  await attendance.save();

  return Attendance.findById(attendance._id)
    .populate('member', 'memberCode firstName lastName phone')
    .populate('trainer', 'trainerCode firstName lastName phone')
    .populate('staff', 'employeeCode firstName lastName designation')
    .lean();
}

async function getTodayAttendance() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [memberCount, trainerCount, staffCount] = await Promise.all([
    Attendance.countDocuments({
      date: { $gte: today, $lt: tomorrow },
      $or: [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }],
    }),
    Attendance.countDocuments({
      date: { $gte: today, $lt: tomorrow },
      entityType: 'TRAINER',
    }),
    Attendance.countDocuments({
      date: { $gte: today, $lt: tomorrow },
      entityType: 'STAFF',
    }),
  ]);

  return {
    todayCount: memberCount,
    memberCount,
    trainerCount,
    staffCount,
    totalCount: memberCount + trainerCount + staffCount,
  };
}

async function getMonthlyEmployeeSummary({ entityType, trainer, staff, month, year }) {
  const targetYear = parseInt(year, 10) || new Date().getFullYear();
  const targetMonth = parseInt(month, 10) || new Date().getMonth() + 1;
  const start = new Date(targetYear, targetMonth - 1, 1);
  const end = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);

  const query = {
    entityType,
    date: { $gte: start, $lte: end },
  };
  if (trainer) query.trainer = trainer;
  if (staff) query.staff = staff;

  const records = await Attendance.find(query).sort({ date: -1 }).lean();
  const present = records.filter((r) => r.status === 'PRESENT').length;
  const late = records.filter((r) => r.status === 'LATE').length;
  const halfDay = records.filter((r) => r.status === 'HALF_DAY').length;
  const totalMinutes = records.reduce((sum, r) => sum + (r.duration || 0), 0);

  return {
    month: targetMonth,
    year: targetYear,
    totalDays: records.length,
    present,
    late,
    halfDay,
    totalHours: parseFloat((totalMinutes / 60).toFixed(1)),
    records,
  };
}

module.exports = {
  getAttendances,
  checkIn,
  checkOut,
  getTodayAttendance,
  getMonthlyEmployeeSummary,
};
