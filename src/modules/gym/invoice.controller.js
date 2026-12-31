const invoiceService = require('./invoice.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const ApiError = require('../../utils/ApiError');
const { recordAudit } = require('../../middleware/auth.middleware');

function assertInvoiceReadAccess(req, invoice) {
  if (req.user.role === 'MEMBER') {
    const memberId = invoice.member?._id || invoice.member;
    if (String(memberId) !== String(req.user.linkedMember)) {
      throw new ApiError(403, 'Members can only access their own invoices');
    }
  }
}

const createInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.createInvoice(req.body);
  await recordAudit(req, {
    action: 'CREATE_INVOICE',
    resourceType: 'Invoice',
    resourceId: invoice._id,
    details: { invoiceNumber: invoice.invoiceNumber },
  });
  success(res, { data: invoice, message: 'Invoice created successfully', statusCode: 201 });
});

const getInvoices = asyncHandler(async (req, res) => {
  const filters = {};
  if (req.user.role === 'MEMBER') {
    if (!req.user.linkedMember) throw new ApiError(403, 'Member profile not linked');
    filters.member = req.user.linkedMember;
  }
  const result = await invoiceService.getInvoices(filters, req.query);
  success(res, {
    data: result.invoices,
    message: 'Invoices retrieved successfully',
    meta: result.pagination,
  });
});

const getInvoiceById = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.getInvoiceById(req.params.id);
  assertInvoiceReadAccess(req, invoice);
  success(res, { data: invoice, message: 'Invoice retrieved successfully' });
});

const getInvoicePdf = asyncHandler(async (req, res) => {
  const { invoice, pdfBuffer } = await invoiceService.generateInvoicePdf(req.params.id);
  assertInvoiceReadAccess(req, invoice);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  res.send(pdfBuffer);
});

const getInvoiceByNumber = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.getInvoiceByNumber(req.params.invoiceNumber);
  assertInvoiceReadAccess(req, invoice);
  success(res, { data: invoice, message: 'Invoice retrieved successfully' });
});

const updateInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.updateInvoice(req.params.id, req.body);
  success(res, { data: invoice, message: 'Invoice updated successfully' });
});

const markAsPaid = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.markAsPaid(req.params.id, req.body, req.user);
  await recordAudit(req, {
    action: 'RECORD_INVOICE_PAYMENT',
    resourceType: 'Invoice',
    resourceId: invoice._id,
    details: { status: invoice.status, paidAmount: invoice.paidAmount },
  });
  success(res, { data: invoice, message: 'Invoice payment recorded successfully' });
});

const cancelInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.cancelInvoice(req.params.id, req.body.reason);
  success(res, { data: invoice, message: 'Invoice cancelled' });
});

const sendInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.sendInvoice(req.params.id);
  success(res, { data: invoice, message: 'Invoice sent successfully' });
});

const deleteInvoice = asyncHandler(async (req, res) => {
  await invoiceService.deleteInvoice(req.params.id);
  success(res, { data: null, message: 'Invoice deleted successfully' });
});

const getOverdueInvoices = asyncHandler(async (req, res) => {
  const invoices = await invoiceService.getOverdueInvoices();
  success(res, { data: invoices, message: 'Overdue invoices retrieved successfully' });
});

const getMemberInvoices = asyncHandler(async (req, res) => {
  if (req.user.role === 'MEMBER' && String(req.user.linkedMember) !== req.params.memberId) {
    throw new ApiError(403, 'Members can only view their own invoices');
  }
  const invoices = await invoiceService.getMemberInvoices(req.params.memberId, req.query);
  success(res, { data: invoices, message: 'Member invoices retrieved successfully' });
});

const getInvoiceStatistics = asyncHandler(async (req, res) => {
  const stats = await invoiceService.getInvoiceStatistics(req.query);
  success(res, { data: stats, message: 'Invoice statistics retrieved successfully' });
});

module.exports = {
  createInvoice,
  getInvoices,
  getInvoiceById,
  getInvoicePdf,
  getInvoiceByNumber,
  updateInvoice,
  markAsPaid,
  cancelInvoice,
  sendInvoice,
  deleteInvoice,
  getOverdueInvoices,
  getMemberInvoices,
  getInvoiceStatistics,
};
