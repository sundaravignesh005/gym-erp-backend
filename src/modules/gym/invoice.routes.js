const router = require('express').Router();
const invoiceController = require('./invoice.controller');
const { authenticate, authorize } = require('../../middleware/auth.middleware');

router.use(authenticate);

// Invoice CRUD
router.post('/', authorize('ADMIN', 'STAFF'), invoiceController.createInvoice);
router.get('/', authorize('ADMIN', 'STAFF', 'MEMBER'), invoiceController.getInvoices);
router.get('/overdue', authorize('ADMIN', 'STAFF'), invoiceController.getOverdueInvoices);
router.get('/stats', authorize('ADMIN', 'STAFF'), invoiceController.getInvoiceStatistics);
router.get('/number/:invoiceNumber', authorize('ADMIN', 'STAFF', 'MEMBER'), invoiceController.getInvoiceByNumber);
router.get('/member/:memberId', authorize('ADMIN', 'STAFF', 'MEMBER'), invoiceController.getMemberInvoices);
router.get('/:id/pdf', authorize('ADMIN', 'STAFF', 'MEMBER'), invoiceController.getInvoicePdf);
router.get('/:id', authorize('ADMIN', 'STAFF', 'MEMBER'), invoiceController.getInvoiceById);
router.put('/:id', authorize('ADMIN'), invoiceController.updateInvoice);
router.delete('/:id', authorize('ADMIN'), invoiceController.deleteInvoice);

// Invoice actions
router.patch('/:id/pay', authorize('ADMIN', 'STAFF'), invoiceController.markAsPaid);
router.patch('/:id/cancel', authorize('ADMIN'), invoiceController.cancelInvoice);
router.patch('/:id/send', authorize('ADMIN', 'STAFF'), invoiceController.sendInvoice);

module.exports = router;
