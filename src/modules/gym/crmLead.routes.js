const router = require('express').Router();
const crmController = require('./crmLead.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN', 'STAFF'));

router.get('/stats', crmController.getLeadStats);
router.get('/', crmController.listLeads);
router.get('/:id', crmController.getLeadById);
router.post('/', crmController.createLead);
router.put('/:id', crmController.updateLead);
router.post('/:id/communications', crmController.addCommunication);
router.delete('/:id', authorize('ADMIN'), crmController.deleteLead);

module.exports = router;
