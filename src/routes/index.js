const router = require('express').Router();

// Auth & Gym ERP routes
router.use('/health', require('../modules/health/health.routes'));
router.use('/auth', require('../modules/auth/auth.routes'));
router.use('/gym', require('../modules/gym/gym.routes'));

module.exports = router;
