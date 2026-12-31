const router = require('express').Router();
const ptPackageController = require('./ptPackage.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'));

// PT Package CRUD
router.post('/', ptPackageController.createPTPackage);
router.get('/', ptPackageController.getPTPackages);
router.get('/expiring', ptPackageController.getExpiringPackages);
router.get('/member/:memberId/active', ptPackageController.getMemberActivePackages);
router.get('/:id', ptPackageController.getPTPackageById);
router.put('/:id', ptPackageController.updatePTPackage);

// PT Package actions
router.post('/:id/sessions', ptPackageController.addSession);
router.patch('/:id/sessions/:sessionIndex', ptPackageController.updateSessionStatus);
router.patch('/:id/cancel', ptPackageController.cancelPTPackage);

module.exports = router;
