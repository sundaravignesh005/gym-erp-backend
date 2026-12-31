const Attendance = require('./attendance.model');
const Member = require('./member.model');
const ApiError = require('../../utils/ApiError');

/**
 * Get attendance statistics for a date range
 */
async function getAttendanceStats(filters = {}) {
  const { fromDate, toDate } = filters;

  const query = { $or: [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }] };

  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) query.date.$lte = new Date(toDate);
  }

  // Total attendance count
  const totalAttendance = await Attendance.countDocuments(query);

  // Check-ins vs Check-outs
  const checkInCount = await Attendance.countDocuments({
    ...query,
    checkInTime: { $exists: true, $ne: null },
  });
  const checkOutCount = await Attendance.countDocuments({
    ...query,
    checkOutTime: { $exists: true, $ne: null },
  });

  // Unique members
  const uniqueMembers = await Attendance.distinct('member', query);

  // Average daily attendance
  const attendanceByDate = await Attendance.aggregate([
    { $match: query },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
        count: { $sum: 1 },
      },
    },
  ]);

  const avgDailyAttendance =
    attendanceByDate.length > 0
      ? (
          attendanceByDate.reduce((sum, day) => sum + day.count, 0) /
          attendanceByDate.length
        ).toFixed(2)
      : 0;

  return {
    totalAttendance,
    checkInCount,
    checkOutCount,
    uniqueMembers: uniqueMembers.length,
    avgDailyAttendance: parseFloat(avgDailyAttendance),
    attendanceByDate,
  };
}

/**
 * Get peak hours analysis
 */
async function getPeakHours(filters = {}) {
  const { fromDate, toDate } = filters;

  const query = { $or: [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }] };

  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) query.date.$lte = new Date(toDate);
  }

  const peakHours = await Attendance.aggregate([
    { $match: query },
    {
      $project: {
        hour: { $hour: '$checkInTime' },
      },
    },
    {
      $group: {
        _id: '$hour',
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Format hours (0-23 to readable format)
  const formattedPeakHours = peakHours.map((item) => ({
    hour: item._id,
    timeRange: `${item._id.toString().padStart(2, '0')}:00 - ${(item._id + 1)
      .toString()
      .padStart(2, '0')}:00`,
    count: item.count,
  }));

  // Find peak hour
  const peakHour = formattedPeakHours.reduce(
    (max, curr) => (curr.count > max.count ? curr : max),
    formattedPeakHours[0] || { hour: 0, count: 0 }
  );

  return {
    hourlyDistribution: formattedPeakHours,
    peakHour: peakHour.timeRange,
    peakHourCount: peakHour.count,
  };
}

/**
 * Get weekly attendance trends
 */
async function getWeeklyTrends(filters = {}) {
  const { fromDate, toDate } = filters;

  const query = { $or: [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }] };

  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) query.date.$lte = new Date(toDate);
  }

  const weeklyTrends = await Attendance.aggregate([
    { $match: query },
    {
      $project: {
        dayOfWeek: { $dayOfWeek: '$date' }, // 1=Sunday, 7=Saturday
      },
    },
    {
      $group: {
        _id: '$dayOfWeek',
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const dayNames = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];

  const formattedTrends = weeklyTrends.map((item) => ({
    dayOfWeek: item._id,
    dayName: dayNames[item._id - 1],
    count: item.count,
  }));

  // Find busiest day
  const busiestDay = formattedTrends.reduce(
    (max, curr) => (curr.count > max.count ? curr : max),
    formattedTrends[0] || { dayName: 'N/A', count: 0 }
  );

  return {
    weeklyDistribution: formattedTrends,
    busiestDay: busiestDay.dayName,
    busiestDayCount: busiestDay.count,
  };
}

/**
 * Get member attendance report
 */
async function getMemberAttendanceReport(memberId, filters = {}) {
  const { fromDate, toDate } = filters;

  const query = { member: memberId };

  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) query.date.$lte = new Date(toDate);
  }

  const totalVisits = await Attendance.countDocuments(query);

  const attendanceRecords = await Attendance.find(query)
    .sort({ date: -1 })
    .limit(30)
    .select('date checkInTime checkOutTime duration');

  // Calculate average duration
  const avgDuration = await Attendance.aggregate([
    { $match: { ...query, duration: { $exists: true, $ne: null } } },
    {
      $group: {
        _id: null,
        avgDuration: { $avg: '$duration' },
      },
    },
  ]);

  return {
    totalVisits,
    avgDuration: avgDuration[0]?.avgDuration
      ? parseFloat(avgDuration[0].avgDuration.toFixed(2))
      : 0,
    recentAttendance: attendanceRecords,
  };
}

/**
 * Get attendance comparison (current period vs previous period)
 */
async function getAttendanceComparison(fromDate, toDate) {
  const from = new Date(fromDate);
  const to = new Date(toDate);

  // Calculate duration
  const duration = to - from;

  // Previous period
  const prevFrom = new Date(from.getTime() - duration);
  const prevTo = new Date(from);

  const currentCount = await Attendance.countDocuments({
    $or: [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }],
    date: { $gte: from, $lte: to },
  });

  const previousCount = await Attendance.countDocuments({
    $or: [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }],
    date: { $gte: prevFrom, $lte: prevTo },
  });

  const change = currentCount - previousCount;
  const percentageChange =
    previousCount > 0 ? ((change / previousCount) * 100).toFixed(2) : 0;

  return {
    current: {
      period: `${from.toLocaleDateString()} - ${to.toLocaleDateString()}`,
      count: currentCount,
    },
    previous: {
      period: `${prevFrom.toLocaleDateString()} - ${prevTo.toLocaleDateString()}`,
      count: previousCount,
    },
    change: {
      absolute: change,
      percentage: parseFloat(percentageChange),
      trend: change > 0 ? 'UP' : change < 0 ? 'DOWN' : 'STABLE',
    },
  };
}

/**
 * Get inactive members (members who haven't checked in recently)
 */
async function getInactiveMembers(daysInactive = 7) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysInactive);

  // Get all active members
  const activeMembers = await Member.find({
    status: 'ACTIVE',
  }).select('_id firstName lastName memberCode email phone');

  // Get members who checked in after cutoff date
  const recentlyActiveMembers = await Attendance.distinct('member', {
    date: { $gte: cutoffDate },
  });

  // Filter inactive members
  const inactiveMembers = activeMembers.filter(
    (member) =>
      !recentlyActiveMembers.some((id) => id && id.toString() === member._id.toString())
  );

  // Get last attendance for each inactive member
  const inactiveMembersWithLastVisit = await Promise.all(
    inactiveMembers.map(async (member) => {
      const lastVisit = await Attendance.findOne({
        member: member._id,
      })
        .sort({ date: -1 })
        .select('date');

      return {
        ...member.toObject(),
        lastVisitDate: lastVisit?.date || null,
        daysInactive: lastVisit
          ? Math.floor((new Date() - lastVisit.date) / (1000 * 60 * 60 * 24))
          : null,
      };
    })
  );

  return inactiveMembersWithLastVisit;
}

/**
 * Get monthly attendance report
 */
async function getMonthlyReport(year, month) {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);

  const dailyAttendance = await Attendance.aggregate([
    {
      $match: {
        $or: [{ entityType: 'MEMBER' }, { entityType: { $exists: false } }],
        date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: { $dayOfMonth: '$date' },
        count: { $sum: 1 },
        uniqueMembers: { $addToSet: '$member' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const formattedReport = dailyAttendance.map((item) => ({
    day: item._id,
    date: new Date(year, month - 1, item._id).toISOString().split('T')[0],
    count: item.count,
    uniqueMembers: item.uniqueMembers.length,
  }));

  const totalCheckIns = dailyAttendance.reduce(
    (sum, day) => sum + day.count,
    0
  );
  const avgDaily = dailyAttendance.length > 0 ? (totalCheckIns / dailyAttendance.length).toFixed(2) : '0';

  return {
    year,
    month,
    totalCheckIns,
    avgDailyAttendance: parseFloat(avgDaily),
    dailyBreakdown: formattedReport,
  };
}

module.exports = {
  getAttendanceStats,
  getPeakHours,
  getWeeklyTrends,
  getMemberAttendanceReport,
  getAttendanceComparison,
  getInactiveMembers,
  getMonthlyReport,
};
