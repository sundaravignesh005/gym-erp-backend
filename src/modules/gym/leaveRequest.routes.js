const router = require('express').Router();
const leaveController = require('./leaveRequest.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get('/', authorize('ADMIN', 'STAFF', 'TRAINER'), leaveController.listLeaves);
router.post('/', authorize('ADMIN', 'STAFF', 'TRAINER'), leaveController.createLeave);
router.patch('/:id/review', authorize('ADMIN'), leaveController.reviewLeave);

module.exports = router;
