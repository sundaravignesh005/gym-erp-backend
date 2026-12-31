const router = require('express').Router();
const trainerController = require('./trainer.controller');
const trainerMatchingController = require('./trainerMatching.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

// Role-specific self routes (must come before :id)
router.get('/me/members', authorize('TRAINER'), trainerController.getMyMembers);
router.get('/me/schedule', authorize('TRAINER'), trainerController.getMySchedule);
router.get('/my-trainer', authorize('MEMBER'), trainerController.getMyAssignedTrainer);

// Smart matching routes (before :id routes)
router.get('/recommend/:memberId', authorize('ADMIN', 'STAFF'), trainerMatchingController.recommendTrainers);
router.post('/assign', authorize('ADMIN', 'STAFF'), trainerMatchingController.assignTrainer);
router.get('/:trainerId/assignments', authorize('ADMIN', 'STAFF', 'TRAINER'), trainerMatchingController.getTrainerAssignments);

// CRUD routes
router.get('/', authorize('ADMIN', 'STAFF'), trainerController.getTrainers);
router.get('/:id', authorize('ADMIN', 'STAFF', 'TRAINER'), trainerController.getTrainerById);
router.post('/', authorize('ADMIN'), trainerController.createTrainer);
router.post('/:id/create-login', authorize('ADMIN'), trainerController.createTrainerLogin);
router.put('/:id', authorize('ADMIN', 'TRAINER'), trainerController.updateTrainer);
router.delete('/:id', authorize('ADMIN'), trainerController.deleteTrainer);

module.exports = router;
