const router = require('express').Router();
const workoutPlanController = require('./workoutPlan.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'TRAINER', 'MEMBER'));

// Workout plan CRUD
router.get('/', workoutPlanController.getWorkoutPlans);
router.get('/stats', workoutPlanController.getWorkoutPlanStats);
router.get('/:id', workoutPlanController.getWorkoutPlanById);
router.post('/', workoutPlanController.createWorkoutPlan);
router.put('/:id', workoutPlanController.updateWorkoutPlan);
router.delete('/:id', workoutPlanController.deleteWorkoutPlan);

// Member assessment context
router.get('/member/:memberId/assessment-context', workoutPlanController.getMemberAssessmentContext);

// Plan actions
router.patch('/:id/activate', workoutPlanController.activateWorkoutPlan);
router.patch('/:id/complete', workoutPlanController.completeWorkoutPlan);

module.exports = router;
