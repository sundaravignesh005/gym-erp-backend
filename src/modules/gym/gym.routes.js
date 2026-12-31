const router = require('express').Router();

router.use('/members', require('./member.routes'));
router.use('/plans', require('./membershipPlan.routes'));
router.use('/memberships', require('./membership.routes'));
router.use('/attendance', require('./attendance.routes'));
router.use('/trainers', require('./trainer.routes'));
router.use('/staff', require('./staff.routes'));
router.use('/crm', require('./crmLead.routes'));
router.use('/leaves', require('./leaveRequest.routes'));
router.use('/salaries', require('./salary.routes'));
router.use('/dashboard', require('./dashboard.routes'));
router.use('/ai', require('./ai.routes'));
router.use('/settings', require('./gymSettings.routes'));
router.use('/workout-plans', require('./workoutPlan.routes'));
router.use('/workout-templates', require('./workoutTemplate.routes'));
router.use('/workout-schedules', require('./workoutSchedule.routes'));
router.use('/workout-sessions', require('./workoutTracking.routes'));
router.use('/bookings', require('./booking.routes'));
router.use('/pt-packages', require('./ptPackage.routes'));
router.use('/assessments', require('./fitnessAssessment.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/whatsapp-notifications', require('./whatsappNotification.routes'));
router.use('/invoices', require('./invoice.routes'));
router.use('/payments', require('./payment.routes'));
router.use('/equipment', require('./equipment.routes'));
router.use('/exercises', require('./exercise.routes'));

module.exports = router;
