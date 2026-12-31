const router = require('express').Router();
const paymentController = require('./payment.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get('/', authorize('ADMIN', 'STAFF', 'MEMBER'), paymentController.getPayments);
router.post('/', authorize('ADMIN', 'STAFF'), paymentController.createPayment);

module.exports = router;
