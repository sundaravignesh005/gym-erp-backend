const router = require('express').Router();
const aiController = require('./ai.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate, authorize('ADMIN'));

router.post('/assistant', aiController.askAssistant);
router.get('/crm-insights', aiController.getCrmInsights);
router.get('/retention-insights', aiController.getRetentionInsights);
router.get('/revenue-insights', aiController.getRevenueInsights);

module.exports = router;
