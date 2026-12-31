const router = require('express').Router();
const attendanceController = require('./attendance.controller');
const attendanceAnalyticsController = require('./attendanceAnalytics.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

// Basic attendance
router.get('/', authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'), attendanceController.getAttendances);
router.get('/today', authorize('ADMIN', 'STAFF', 'TRAINER'), attendanceController.getTodayAttendance);
router.get('/monthly-summary', authorize('ADMIN', 'STAFF', 'TRAINER'), attendanceController.getMonthlyEmployeeSummary);
router.post('/check-in', authorize('ADMIN', 'STAFF', 'TRAINER'), attendanceController.checkIn);
router.patch('/:id/check-out', authorize('ADMIN', 'STAFF', 'TRAINER'), attendanceController.checkOut);

// Analytics routes
router.get('/analytics/stats', authorize('ADMIN', 'STAFF'), attendanceAnalyticsController.getAttendanceStats);
router.get('/analytics/peak-hours', authorize('ADMIN', 'STAFF'), attendanceAnalyticsController.getPeakHours);
router.get('/analytics/weekly-trends', authorize('ADMIN', 'STAFF'), attendanceAnalyticsController.getWeeklyTrends);
router.get('/analytics/comparison', authorize('ADMIN', 'STAFF'), attendanceAnalyticsController.getAttendanceComparison);
router.get('/analytics/inactive-members', authorize('ADMIN', 'STAFF'), attendanceAnalyticsController.getInactiveMembers);
router.get('/analytics/monthly-report', authorize('ADMIN', 'STAFF'), attendanceAnalyticsController.getMonthlyReport);
router.get('/analytics/member/:memberId', authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'), attendanceAnalyticsController.getMemberAttendanceReport);

module.exports = router;
