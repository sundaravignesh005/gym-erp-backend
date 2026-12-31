const router = require('express').Router();
const staffController = require('./staff.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get('/', authorize('ADMIN'), staffController.getStaffList);
router.get('/:id', authorize('ADMIN', 'STAFF'), staffController.getStaffById);
router.post('/', authorize('ADMIN'), staffController.createStaff);
router.put('/:id', authorize('ADMIN'), staffController.updateStaff);
router.delete('/:id', authorize('ADMIN'), staffController.deactivateStaff);
router.post('/:id/create-login', authorize('ADMIN'), staffController.createStaffLogin);

module.exports = router;
