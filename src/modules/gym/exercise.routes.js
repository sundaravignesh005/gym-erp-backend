const express = require('express');
const router = express.Router();
const exerciseController = require('./exercise.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'TRAINER', 'MEMBER'));

// Statistics and grouped routes (before :id routes)
router.get('/stats', exerciseController.getExerciseStats);
router.get('/group-by/category', exerciseController.getExercisesByCategory);
router.get('/group-by/muscle', exerciseController.getExercisesByMuscle);

// CRUD routes
router
  .route('/')
  .get(exerciseController.getExercises)
  .post(exerciseController.createExercise);

router
  .route('/:id')
  .get(exerciseController.getExerciseById)
  .put(exerciseController.updateExercise)
  .delete(exerciseController.deleteExercise);

module.exports = router;
