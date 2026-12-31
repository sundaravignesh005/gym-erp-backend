const attendanceAnalyticsService = require('./attendanceAnalytics.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   GET /api/v1/gym/attendance/analytics/stats
 * @desc    Get attendance statistics
 * @access  Private (Admin/Trainer)
 */
const getAttendanceStats = asyncHandler(async (req, res) => {
  const stats = await attendanceAnalyticsService.getAttendanceStats(req.query);
  success(res, {
    data: stats,
    message: 'Attendance statistics retrieved successfully',
  });
});

/**
 * @route   GET /api/v1/gym/attendance/analytics/peak-hours
 * @desc    Get peak hours analysis
 * @access  Private (Admin/Trainer)
 */
const getPeakHours = asyncHandler(async (req, res) => {
  const peakHours = await attendanceAnalyticsService.getPeakHours(req.query);
  success(res, {
    data: peakHours,
    message: 'Peak hours analysis retrieved successfully',
  });
});

/**
 * @route   GET /api/v1/gym/attendance/analytics/weekly-trends
 * @desc    Get weekly attendance trends
 * @access  Private (Admin/Trainer)
 */
const getWeeklyTrends = asyncHandler(async (req, res) => {
  const trends = await attendanceAnalyticsService.getWeeklyTrends(req.query);
  success(res, {
    data: trends,
    message: 'Weekly trends retrieved successfully',
  });
});

/**
 * @route   GET /api/v1/gym/attendance/analytics/member/:memberId
 * @desc    Get member attendance report
 * @access  Private
 */
const getMemberAttendanceReport = asyncHandler(async (req, res) => {
  const report = await attendanceAnalyticsService.getMemberAttendanceReport(
    req.params.memberId,
    req.query
  );
  success(res, {
    data: report,
    message: 'Member attendance report retrieved successfully',
  });
});

/**
 * @route   GET /api/v1/gym/attendance/analytics/comparison
 * @desc    Get attendance comparison
 * @access  Private (Admin/Trainer)
 */
const getAttendanceComparison = asyncHandler(async (req, res) => {
  const { fromDate, toDate } = req.query;
  const comparison = await attendanceAnalyticsService.getAttendanceComparison(
    fromDate,
    toDate
  );
  success(res, {
    data: comparison,
    message: 'Attendance comparison retrieved successfully',
  });
});

/**
 * @route   GET /api/v1/gym/attendance/analytics/inactive-members
 * @desc    Get inactive members
 * @access  Private (Admin/Trainer)
 */
const getInactiveMembers = asyncHandler(async (req, res) => {
  const daysInactive = req.query.days || 7;
  const members = await attendanceAnalyticsService.getInactiveMembers(
    parseInt(daysInactive)
  );
  success(res, {
    data: members,
    message: 'Inactive members retrieved successfully',
  });
});

/**
 * @route   GET /api/v1/gym/attendance/analytics/monthly-report
 * @desc    Get monthly attendance report
 * @access  Private (Admin/Trainer)
 */
const getMonthlyReport = asyncHandler(async (req, res) => {
  const { year, month } = req.query;
  const report = await attendanceAnalyticsService.getMonthlyReport(
    parseInt(year),
    parseInt(month)
  );
  success(res, {
    data: report,
    message: 'Monthly report retrieved successfully',
  });
});

module.exports = {
  getAttendanceStats,
  getPeakHours,
  getWeeklyTrends,
  getMemberAttendanceReport,
  getAttendanceComparison,
  getInactiveMembers,
  getMonthlyReport,
};
