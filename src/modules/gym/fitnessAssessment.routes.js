const router = require('express').Router();
const fitnessAssessmentController = require('./fitnessAssessment.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'TRAINER', 'MEMBER'));

// Assessment CRUD
router.post('/', fitnessAssessmentController.createAssessment);
router.get('/', fitnessAssessmentController.getAssessments);
router.get('/upcoming', fitnessAssessmentController.getUpcomingAssessments);
router.get('/member/:memberId/history', fitnessAssessmentController.getMemberAssessmentHistory);
router.get('/member/:memberId/progress', fitnessAssessmentController.getMemberProgressComparison);
router.get('/:id', fitnessAssessmentController.getAssessmentById);
router.put('/:id', fitnessAssessmentController.updateAssessment);
router.delete('/:id', fitnessAssessmentController.deleteAssessment);

module.exports = router;
