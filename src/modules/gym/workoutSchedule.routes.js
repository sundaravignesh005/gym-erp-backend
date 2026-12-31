const router = require('express').Router();
const workoutScheduleController = require('./workoutSchedule.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'TRAINER', 'MEMBER'));

// Generate weekly schedule (MUST BE BEFORE /:id routes!)
router.post('/generate-weekly', workoutScheduleController.generateWeeklySchedule);

// Member upcoming schedules (specific routes before generic)
router.get('/member/:memberId/upcoming', workoutScheduleController.getUpcomingSchedules);

// Stats route
router.get('/stats', workoutScheduleController.getScheduleStats);

// Schedule CRUD
router.get('/', workoutScheduleController.getWorkoutSchedules);
router.get('/:id', workoutScheduleController.getWorkoutScheduleById);
router.post('/', workoutScheduleController.createWorkoutSchedule);
router.put('/:id', workoutScheduleController.updateWorkoutSchedule);
router.delete('/:id', workoutScheduleController.deleteWorkoutSchedule);

// Schedule actions
router.patch('/:id/reschedule', workoutScheduleController.rescheduleWorkout);
router.patch('/:id/complete', workoutScheduleController.markAsCompleted);
router.patch('/:id/missed', workoutScheduleController.markAsMissed);

module.exports = router;
