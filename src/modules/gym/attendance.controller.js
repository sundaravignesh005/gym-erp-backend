const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const attendanceService = require('./attendance.service');
const Member = require('./member.model');
const ApiError = require('../../utils/ApiError');

exports.getAttendances = asyncHandler(async (req, res) => {
  const { entityType, member, trainer, staff, fromDate, toDate, date, page, limit, sortBy, sortOrder } = req.query;
  const filters = { entityType, member, trainer, staff, fromDate, toDate, date };

  if (req.user.role === 'MEMBER') {
    if (!req.user.linkedMember) throw new ApiError(403, 'Member profile not linked');
    filters.entityType = 'MEMBER';
    filters.member = req.user.linkedMember;
  } else if (req.user.role === 'TRAINER') {
    if (!req.user.linkedTrainer) throw new ApiError(403, 'Trainer profile not linked');
    if (entityType === 'STAFF') {
      throw new ApiError(403, 'Trainers cannot view staff attendance');
    }
    if (entityType === 'TRAINER') {
      filters.trainer = req.user.linkedTrainer;
    } else if (!member) {
      // If requesting member attendance without specifying member, scope to assigned members
      const assigned = await Member.find({ assignedTrainer: req.user.linkedTrainer }).select('_id').lean();
      const ids = assigned.map((m) => m._id);
      const result = await attendanceService.getAttendances(
        { ...filters, entityType: 'MEMBER' },
        { page, limit: 200, sortBy, sortOrder }
      );
      const filtered = result.attendances.filter((a) => ids.some((id) => String(id) === String(a.member?._id || a.member)));
      return success(res, {
        data: filtered,
        meta: { ...result.pagination, total: filtered.length },
        message: 'Assigned member attendance retrieved successfully',
      });
    } else {
      const m = await Member.findById(member).lean();
      if (!m || String(m.assignedTrainer) !== String(req.user.linkedTrainer)) {
        throw new ApiError(403, 'Access denied to unassigned member attendance');
      }
    }
  } else if (req.user.role === 'STAFF') {
    if (entityType === 'STAFF' && (!req.query.allStaff || staff)) {
      filters.staff = req.user.linkedStaff;
    } else if (entityType === 'TRAINER') {
      throw new ApiError(403, 'Staff cannot access trainer attendance');
    }
  }

  const result = await attendanceService.getAttendances(filters, { page, limit, sortBy, sortOrder });
  success(res, { data: result.attendances, meta: result.pagination, message: 'Attendances retrieved successfully' });
});

exports.checkIn = asyncHandler(async (req, res) => {
  const payload = { ...req.body };

  if (req.user.role === 'STAFF' && payload.entityType === 'STAFF') {
    payload.staff = req.user.linkedStaff;
  } else if (req.user.role === 'TRAINER') {
    if (payload.entityType === 'TRAINER') {
      payload.trainer = req.user.linkedTrainer;
    } else if (payload.entityType === 'STAFF') {
      throw new ApiError(403, 'Trainers cannot mark staff attendance');
    }
  } else if (req.user.role === 'MEMBER') {
    throw new ApiError(403, 'Members cannot self-modify attendance records');
  }

  const attendance = await attendanceService.checkIn(payload, req.user);
  success(res, { data: attendance, message: 'Check-in successful', statusCode: 201 });
});

exports.checkOut = asyncHandler(async (req, res) => {
  if (req.user.role === 'MEMBER') {
    throw new ApiError(403, 'Members cannot modify attendance records');
  }
  const attendance = await attendanceService.checkOut(req.params.id, req.user);
  success(res, { data: attendance, message: 'Check-out successful' });
});

exports.getTodayAttendance = asyncHandler(async (req, res) => {
  const result = await attendanceService.getTodayAttendance();
  success(res, { data: result, message: 'Today attendance retrieved successfully' });
});

exports.getMonthlyEmployeeSummary = asyncHandler(async (req, res) => {
  let { entityType, trainer, staff, month, year } = req.query;
  if (req.user.role === 'STAFF') {
    entityType = 'STAFF';
    staff = req.user.linkedStaff;
    trainer = undefined;
  } else if (req.user.role === 'TRAINER') {
    entityType = 'TRAINER';
    trainer = req.user.linkedTrainer;
    staff = undefined;
  }
  const result = await attendanceService.getMonthlyEmployeeSummary({ entityType, trainer, staff, month, year });
  success(res, { data: result, message: 'Monthly attendance summary retrieved successfully' });
});
