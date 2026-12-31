const router = require('express').Router();
const salaryController = require('./salary.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get('/', authorize('ADMIN', 'TRAINER', 'STAFF'), salaryController.listSalaries);
router.get('/:id/payslip', authorize('ADMIN', 'TRAINER', 'STAFF'), salaryController.downloadPayslipPdf);
router.get('/:id', authorize('ADMIN', 'TRAINER', 'STAFF'), salaryController.getSalaryById);
router.post('/', authorize('ADMIN'), salaryController.createSalary);
router.post('/process-monthly', authorize('ADMIN'), salaryController.processMonthly);
router.patch('/:id/pay', authorize('ADMIN'), salaryController.markPaid);

module.exports = router;
