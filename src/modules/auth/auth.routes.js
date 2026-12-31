const router = require('express').Router();
const authController = require('./auth.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.post('/login', authController.login);

router.get('/me', authenticate, authController.me);
router.patch('/profile', authenticate, authController.updateProfile);
router.patch('/change-password', authenticate, authController.changePassword);

// Admin user & audit management
router.get('/users', authenticate, authorize('ADMIN'), authController.listUsers);
router.post('/users', authenticate, authorize('ADMIN'), authController.createUser);
router.patch('/users/:id', authenticate, authorize('ADMIN'), authController.updateUser);
router.get('/audit-logs', authenticate, authorize('ADMIN'), authController.getAuditLogs);

module.exports = router;
