const LeaveRequest = require('./leaveRequest.model');
const Staff = require('./staff.model');
const ApiError = require('../../utils/ApiError');

async function listLeaves(filters = {}) {
  const query = {};
  if (filters.employeeType) query.employeeType = filters.employeeType;
  if (filters.staff) query.staff = filters.staff;
  if (filters.trainer) query.trainer = filters.trainer;
  if (filters.status) query.status = filters.status;

  return LeaveRequest.find(query)
    .populate('staff', 'employeeCode firstName lastName designation department leaveBalance')
    .populate('trainer', 'trainerCode firstName lastName')
    .populate('reviewedBy', 'name email role')
    .sort({ createdAt: -1 })
    .lean();
}

async function createLeave(data, user) {
  const payload = { ...data };

  if (user.role === 'STAFF') {
    if (!user.linkedStaff) throw new ApiError(400, 'Staff profile not linked');
    payload.employeeType = 'STAFF';
    payload.staff = user.linkedStaff;
    delete payload.trainer;
  } else if (user.role === 'TRAINER') {
    if (!user.linkedTrainer) throw new ApiError(400, 'Trainer profile not linked');
    payload.employeeType = 'TRAINER';
    payload.trainer = user.linkedTrainer;
    delete payload.staff;
  }

  payload.status = 'PENDING';
  const leave = await LeaveRequest.create(payload);
  return LeaveRequest.findById(leave._id)
    .populate('staff', 'employeeCode firstName lastName designation')
    .populate('trainer', 'trainerCode firstName lastName')
    .lean();
}

async function reviewLeave(id, { status, reviewNotes }, reviewer) {
  if (!['APPROVED', 'REJECTED'].includes(status)) {
    throw new ApiError(400, 'Status must be APPROVED or REJECTED');
  }
  const leave = await LeaveRequest.findById(id);
  if (!leave) throw new ApiError(404, 'Leave request not found');
  if (leave.status !== 'PENDING') {
    throw new ApiError(400, `Leave request is already ${leave.status}`);
  }

  leave.status = status;
  leave.reviewedBy = reviewer._id;
  leave.reviewedAt = new Date();
  leave.reviewNotes = reviewNotes;
  await leave.save();

  // Deduct leave balance for staff if approved
  if (status === 'APPROVED' && leave.employeeType === 'STAFF' && leave.staff) {
    const staff = await Staff.findById(leave.staff);
    if (staff && staff.leaveBalance) {
      const key = leave.leaveType.toLowerCase();
      if (typeof staff.leaveBalance[key] === 'number') {
        staff.leaveBalance[key] = Math.max(0, staff.leaveBalance[key] - (leave.days || 1));
        await staff.save();
      }
    }
  }

  return LeaveRequest.findById(leave._id)
    .populate('staff', 'employeeCode firstName lastName designation leaveBalance')
    .populate('trainer', 'trainerCode firstName lastName')
    .populate('reviewedBy', 'name email')
    .lean();
}

module.exports = {
  listLeaves,
  createLeave,
  reviewLeave,
};
