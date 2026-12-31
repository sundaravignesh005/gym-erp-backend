const router = require('express').Router();
const memberController = require('./member.controller');
const trainerMatchingController = require('./trainerMatching.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get('/', authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'), memberController.getMembers);
router.get('/stats', authorize('ADMIN', 'STAFF'), memberController.getMemberStats);
router.post('/register', authorize('ADMIN', 'STAFF'), memberController.registerMember);
router.get('/:id', authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'), memberController.getMemberById);
router.get('/:memberId/assignment-history', authorize('ADMIN', 'STAFF', 'TRAINER'), trainerMatchingController.getAssignmentHistory);
router.post('/', authorize('ADMIN', 'STAFF'), memberController.createMember);
router.post('/:id/create-login', authorize('ADMIN'), memberController.createMemberLogin);
router.put('/:id', authorize('ADMIN', 'STAFF', 'MEMBER'), memberController.updateMember);
router.delete('/:id', authorize('ADMIN'), memberController.deleteMember);

module.exports = router;
