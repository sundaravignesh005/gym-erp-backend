const router = require('express').Router();
const dashboardController = require('./dashboard.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get('/admin', authorize('ADMIN'), dashboardController.getAdminDashboard);
router.get('/trainer', authorize('TRAINER'), dashboardController.getTrainerDashboard);
router.get('/staff', authorize('STAFF'), dashboardController.getStaffDashboard);
router.get('/member', authorize('MEMBER'), dashboardController.getMemberDashboard);

module.exports = router;
