const router = require('express').Router();
const membershipController = require('./membership.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get('/', authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'), membershipController.getMemberships);
router.get('/stats', authorize('ADMIN', 'STAFF'), membershipController.getMembershipStats);
router.post('/send-expiry-notifications', authorize('ADMIN', 'STAFF'), membershipController.sendExpiryNotifications);
router.get('/:id', authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'), membershipController.getMembershipById);
router.post('/', authorize('ADMIN', 'STAFF'), membershipController.createMembership);
router.put('/:id', authorize('ADMIN'), membershipController.updateMembership);
router.patch('/:id/freeze', authorize('ADMIN'), membershipController.freezeMembership);
router.patch('/:id/unfreeze', authorize('ADMIN'), membershipController.unfreezeMembership);
router.patch('/:id/renew', authorize('ADMIN', 'STAFF'), membershipController.renewMembership);

module.exports = router;
