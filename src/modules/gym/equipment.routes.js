const router = require('express').Router();
const equipmentController = require('./equipment.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'STAFF', 'TRAINER'));

router.get('/', equipmentController.getEquipment);
router.post('/', equipmentController.createEquipment);
router.put('/:id', equipmentController.updateEquipment);

module.exports = router;
