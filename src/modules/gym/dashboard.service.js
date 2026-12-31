const Member = require('./member.model');
const Membership = require('./membership.model');
const MembershipPlan = require('./membershipPlan.model');
const Trainer = require('./trainer.model');
const Staff = require('./staff.model');
const CrmLead = require('./crmLead.model');
const Attendance = require('./attendance.model');
const GymPayment = require('./payment.model');
const Invoice = require('./invoice.model');
const SalaryRecord = require('./salary.model');
const LeaveRequest = require('./leaveRequest.model');
const Booking = require('./booking.model');
const WorkoutSchedule = require('./workoutSchedule.model');
const WorkoutSession = require('./workoutSession.model');

function getLastNMonths(n = 6) {
  const months = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    months.push({ label, year: d.getFullYear(), month: d.getMonth() + 1, start, end });
  }
  return months;
}

async function getAdminDashboard(filters = {}) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const branchFilter = filters.branch && filters.branch !== 'ALL' ? { branch: filters.branch } : {};

  const [
    totalMembers,
    activeMembers,
    expiredMemberships,
    newRegistrations,
    activeTrainers,
    totalStaff,
    monthlyPaymentsAgg,
    totalPaymentsAgg,
    pendingInvoicesAgg,
    upcomingRenewals,
    totalLeads,
    convertedLeads,
    todayAttendance,
    planDistributionAgg,
    paymentModeAgg,
    leadStagesAgg,
  ] = await Promise.all([
    Member.countDocuments(branchFilter),
    Member.countDocuments({ ...branchFilter, status: 'ACTIVE' }),
    Membership.countDocuments({ ...branchFilter, status: 'EXPIRED' }),
    Member.countDocuments({ ...branchFilter, joiningDate: { $gte: monthStart, $lte: monthEnd } }),
    Trainer.countDocuments({ ...branchFilter, status: 'ACTIVE' }),
    Staff.countDocuments({ ...branchFilter, employmentStatus: 'ACTIVE' }),
    GymPayment.aggregate([
      { $match: { ...branchFilter, status: 'SUCCESS', paymentType: { $ne: 'REFUND' }, paymentDate: { $gte: monthStart, $lte: monthEnd } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    GymPayment.aggregate([
      { $match: { ...branchFilter, status: 'SUCCESS', paymentType: { $ne: 'REFUND' } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Invoice.aggregate([
      { $match: { ...branchFilter, status: { $in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] }, pendingAmount: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$pendingAmount' }, count: { $sum: 1 } } },
    ]),
    Membership.countDocuments({
      ...branchFilter,
      status: 'ACTIVE',
      endDate: { $gte: now, $lte: weekAhead },
    }),
    CrmLead.countDocuments(branchFilter),
    CrmLead.countDocuments({ ...branchFilter, stage: 'CONVERTED' }),
    Attendance.countDocuments({
      date: { $gte: todayStart, $lte: todayEnd },
      $or: [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }],
    }),
    Membership.aggregate([
      { $match: { ...branchFilter } },
      { $group: { _id: '$plan', count: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } },
      {
        $lookup: {
          from: 'membershipplans',
          localField: '_id',
          foreignField: '_id',
          as: 'planInfo',
        },
      },
      { $unwind: { path: '$planInfo', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          name: { $ifNull: ['$planInfo.planName', 'Unknown Plan'] },
          count: 1,
          revenue: 1,
        },
      },
    ]),
    GymPayment.aggregate([
      { $match: { ...branchFilter, status: 'SUCCESS' } },
      { $group: { _id: '$paymentMode', amount: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { amount: -1 } },
    ]),
    CrmLead.aggregate([
      { $match: branchFilter },
      { $group: { _id: '$stage', count: { $sum: 1 } } },
    ]),
  ]);

  const months = getLastNMonths(6);
  const monthlySeries = await Promise.all(
    months.map(async (m) => {
      const [revAgg, newMemCount, renewalsCount, leadsCount] = await Promise.all([
        GymPayment.aggregate([
          { $match: { ...branchFilter, status: 'SUCCESS', paymentType: { $ne: 'REFUND' }, paymentDate: { $gte: m.start, $lte: m.end } } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        Member.countDocuments({ ...branchFilter, joiningDate: { $gte: m.start, $lte: m.end } }),
        Membership.countDocuments({ ...branchFilter, renewalCount: { $gt: 0 }, startDate: { $gte: m.start, $lte: m.end } }),
        CrmLead.countDocuments({ ...branchFilter, createdAt: { $gte: m.start, $lte: m.end } }),
      ]);
      return {
        month: m.label,
        revenue: revAgg[0]?.total || 0,
        newMembers: newMemCount,
        renewals: renewalsCount,
        leads: leadsCount,
      };
    })
  );

  const conversionRate = totalLeads > 0 ? parseFloat(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;

  return {
    kpis: {
      totalMembers,
      activeMembers,
      expiredMembers: expiredMemberships,
      newRegistrations,
      activeTrainers,
      totalStaff,
      monthlyRevenue: monthlyPaymentsAgg[0]?.total || 0,
      totalRevenue: totalPaymentsAgg[0]?.total || 0,
      pendingPayments: pendingInvoicesAgg[0]?.total || 0,
      pendingInvoicesCount: pendingInvoicesAgg[0]?.count || 0,
      upcomingRenewals,
      crmLeads: totalLeads,
      convertedLeads,
      conversionRate,
      todayAttendance,
    },
    charts: {
      monthlyRevenue: monthlySeries.map((s) => ({ month: s.month, revenue: s.revenue })),
      memberGrowth: monthlySeries.map((s) => ({ month: s.month, newMembers: s.newMembers })),
      monthlyRenewals: monthlySeries.map((s) => ({ month: s.month, renewals: s.renewals })),
      membershipDistribution: planDistributionAgg,
      paymentCollection: paymentModeAgg.map((p) => ({ mode: p._id || 'OTHER', amount: p.amount, count: p.count })),
      leadConversion: leadStagesAgg.map((l) => ({ stage: l._id, count: l.count })),
    },
  };
}

async function getTrainerDashboard(trainerId) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    trainer,
    assignedMembers,
    todaysBookings,
    todaysSchedules,
    upcomingBookings,
    upcomingSchedules,
    trainerAttendanceMonth,
    todayTrainerAttendance,
    salaries,
    recentSessions,
  ] = await Promise.all([
    Trainer.findById(trainerId).lean({ virtuals: true }),
    Member.find({ assignedTrainer: trainerId })
      .select('memberCode firstName lastName phone email status')
      .lean({ virtuals: true }),
    Booking.find({ trainer: trainerId, date: { $gte: todayStart, $lte: todayEnd } })
      .populate('member', 'memberCode firstName lastName phone')
      .sort({ startTime: 1 })
      .lean(),
    WorkoutSchedule.find({ trainer: trainerId, scheduledDate: { $gte: todayStart, $lte: todayEnd } }).lean(),
    Booking.find({ trainer: trainerId, date: { $gte: todayStart }, status: { $in: ['PENDING', 'CONFIRMED'] } })
      .populate('member', 'memberCode firstName lastName')
      .sort({ date: 1, startTime: 1 })
      .limit(10)
      .lean(),
    WorkoutSchedule.find({ trainer: trainerId, scheduledDate: { $gte: todayStart }, status: 'SCHEDULED' })
      .sort({ scheduledDate: 1 })
      .limit(10)
      .lean(),
    Attendance.find({ entityType: 'TRAINER', trainer: trainerId, date: { $gte: monthStart } }).lean(),
    Attendance.findOne({ entityType: 'TRAINER', trainer: trainerId, date: { $gte: todayStart, $lte: todayEnd } }).lean(),
    SalaryRecord.find({ employeeType: 'TRAINER', trainer: trainerId }).sort({ year: -1, month: -1 }).limit(6).lean(),
    WorkoutSession.find({ trainer: trainerId })
      .populate('member', 'memberCode firstName lastName')
      .sort({ date: -1 })
      .limit(8)
      .lean(),
  ]);

  const memberIds = assignedMembers.map((m) => m._id);
  const recentMemberCheckIns = memberIds.length > 0
    ? await Attendance.find({ member: { $in: memberIds } })
        .populate('member', 'memberCode firstName lastName')
        .sort({ date: -1, checkInTime: -1 })
        .limit(10)
        .lean()
    : [];

  return {
    trainer,
    summary: {
      totalAssignedMembers: assignedMembers.length,
      todaysSessionsCount: todaysBookings.length + todaysSchedules.length,
      monthlyAttendanceDays: trainerAttendanceMonth.length,
      todayAttendanceStatus: todayTrainerAttendance ? (todayTrainerAttendance.checkOutTime ? 'CHECKED_OUT' : 'CHECKED_IN') : 'NOT_CHECKED_IN',
      latestSalary: salaries[0] || null,
    },
    assignedMembers,
    todaysBookings,
    todaysSchedules,
    upcomingBookings,
    upcomingSchedules,
    todayAttendance: todayTrainerAttendance,
    salaries,
    recentActivities: [
      ...recentSessions.map((s) => ({
        type: 'SESSION',
        title: `Session with ${s.member?.firstName || 'Member'} ${s.member?.lastName || ''}`.trim(),
        status: s.status,
        date: s.date,
      })),
      ...recentMemberCheckIns.map((a) => ({
        type: 'ATTENDANCE',
        title: `${a.member?.firstName || 'Member'} ${a.member?.lastName || ''} checked in`.trim(),
        status: a.checkOutTime ? 'Completed' : 'Inside Gym',
        date: a.checkInTime || a.date,
      })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10),
  };
}

async function getStaffDashboard(staffId) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [staff, todayAttendance, monthlyAttendance, leaves, salaries] = await Promise.all([
    Staff.findById(staffId).lean({ virtuals: true }),
    Attendance.findOne({ entityType: 'STAFF', staff: staffId, date: { $gte: todayStart, $lte: todayEnd } })
      .sort({ checkInTime: -1 })
      .lean(),
    Attendance.find({ entityType: 'STAFF', staff: staffId, date: { $gte: monthStart } })
      .sort({ date: -1 })
      .lean(),
    LeaveRequest.find({ employeeType: 'STAFF', staff: staffId }).sort({ createdAt: -1 }).limit(10).lean(),
    SalaryRecord.find({ employeeType: 'STAFF', staff: staffId }).sort({ year: -1, month: -1 }).limit(6).lean(),
  ]);

  const presentDays = monthlyAttendance.filter((a) => a.status === 'PRESENT').length;
  const lateDays = monthlyAttendance.filter((a) => a.status === 'LATE').length;
  const totalHours = parseFloat(
    (monthlyAttendance.reduce((sum, a) => sum + (a.duration || 0), 0) / 60).toFixed(1)
  );

  return {
    staff,
    todayAttendance,
    todayStatus: todayAttendance ? (todayAttendance.checkOutTime ? 'CHECKED_OUT' : 'CHECKED_IN') : 'NOT_CHECKED_IN',
    monthlySummary: {
      totalDays: monthlyAttendance.length,
      presentDays,
      lateDays,
      totalHours,
    },
    leaveBalance: staff?.leaveBalance || { casual: 12, sick: 8, annual: 15 },
    recentLeaves: leaves,
    latestSalary: salaries[0] || null,
    recentPayslips: salaries,
  };
}

async function getMemberDashboard(memberId) {
  const [member, memberships, recentAttendance, payments, invoices] = await Promise.all([
    Member.findById(memberId)
      .populate('assignedTrainer', 'trainerCode firstName lastName email phone specialization experience qualification')
      .lean({ virtuals: true }),
    Membership.find({ member: memberId })
      .populate('plan', 'planCode planName duration price benefits')
      .sort({ startDate: -1 })
      .lean({ virtuals: true }),
    Attendance.find({ member: memberId }).sort({ date: -1, checkInTime: -1 }).limit(15).lean(),
    GymPayment.find({ member: memberId }).sort({ paymentDate: -1 }).limit(15).lean(),
    Invoice.find({ member: memberId }).sort({ invoiceDate: -1 }).limit(15).lean(),
  ]);

  const activeMembership =
    memberships.find((m) => m.status === 'ACTIVE') ||
    memberships[0] ||
    null;

  const lastPayment = payments[0] || null;
  const totalPending = invoices
    .filter((inv) => inv.status !== 'CANCELLED' && inv.status !== 'PAID')
    .reduce((sum, inv) => sum + (inv.pendingAmount || 0), 0);

  let paymentStatus = 'NO_DUES';
  if (totalPending > 0) {
    paymentStatus = activeMembership?.paidAmount > 0 ? 'PARTIALLY_PAID' : 'PENDING';
  } else if (lastPayment) {
    paymentStatus = 'PAID';
  }

  return {
    member,
    activeMembership,
    membershipHistory: memberships,
    recentAttendance,
    paymentStatus,
    totalPending,
    lastPayment,
    payments,
    invoices,
    assignedTrainer: member?.assignedTrainer || null,
  };
}

module.exports = {
  getAdminDashboard,
  getTrainerDashboard,
  getStaffDashboard,
  getMemberDashboard,
};
