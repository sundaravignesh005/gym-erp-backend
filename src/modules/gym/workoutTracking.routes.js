const router = require('express').Router();
const workoutTrackingController = require('./workoutTracking.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'TRAINER', 'MEMBER'));

// Workout sessions
router.post('/', workoutTrackingController.createWorkoutSession);
router.get('/', workoutTrackingController.getWorkoutSessions);
router.get('/member/:memberId/today', workoutTrackingController.getTodayWorkout);
router.put('/:id', workoutTrackingController.updateWorkoutSession);
router.patch('/:id/complete', workoutTrackingController.completeWorkoutSession);

// Workout progress
router.get('/progress/member/:memberId', workoutTrackingController.getMemberProgress);
router.get('/progress/member/:memberId/personal-bests', workoutTrackingController.getPersonalBests);

// Workout stats
router.get('/stats/member/:memberId', workoutTrackingController.getMemberWorkoutStats);

module.exports = router;
