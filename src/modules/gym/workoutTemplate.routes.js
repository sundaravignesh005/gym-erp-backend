const router = require('express').Router();
const workoutTemplateController = require('./workoutTemplate.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'TRAINER'));

// Template CRUD
router.get('/', workoutTemplateController.getWorkoutTemplates);
router.get('/stats', workoutTemplateController.getWorkoutTemplateStats);
router.get('/:id', workoutTemplateController.getWorkoutTemplateById);
router.post('/', workoutTemplateController.createWorkoutTemplate);
router.put('/:id', workoutTemplateController.updateWorkoutTemplate);
router.delete('/:id', workoutTemplateController.deleteWorkoutTemplate);

// Template actions
router.post('/:id/duplicate', workoutTemplateController.duplicateWorkoutTemplate);
router.patch('/:id/archive', workoutTemplateController.archiveWorkoutTemplate);

module.exports = router;
