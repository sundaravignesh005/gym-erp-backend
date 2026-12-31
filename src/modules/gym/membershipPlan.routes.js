const router = require('express').Router();
const planController = require('./membershipPlan.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get('/', authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'), planController.getPlans);
router.get('/:id', authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'), planController.getPlanById);
router.post('/', authorize('ADMIN'), planController.createPlan);
router.put('/:id', authorize('ADMIN'), planController.updatePlan);
router.delete('/:id', authorize('ADMIN'), planController.deletePlan);

module.exports = router;
