const Invoice = require('./invoice.model');
const GymPayment = require('./payment.model');
const Membership = require('./membership.model');
const GymSettings = require('./gymSettings.model');
const ApiError = require('../../utils/ApiError');
const { generateInvoicePdfBuffer } = require('./pdf.service');

/**
 * Create invoice
 */
async function createInvoice(data) {
  const payload = { ...data };
  if (payload.membership && (!payload.planName || !payload.startDate)) {
    const ms = await Membership.findById(payload.membership).populate('plan').lean();
    if (ms) {
      payload.planName = payload.planName || ms.plan?.planName;
      payload.membershipDuration = payload.membershipDuration || (ms.plan?.duration ? `${ms.plan.duration.value} ${ms.plan.duration.unit}` : undefined);
      payload.startDate = payload.startDate || ms.startDate;
      payload.expiryDate = payload.expiryDate || ms.endDate;
      payload.registrationFee = payload.registrationFee ?? ms.registrationFee;
      payload.membershipAmount = payload.membershipAmount ?? ms.amount;
    }
  }
  const invoice = new Invoice(payload);
  await invoice.save();
  return invoice.populate('member', 'firstName lastName memberCode email phone address');
}

/**
 * Get invoices with filters
 */
async function getInvoices(filters = {}, options = {}) {
  const {
    page = 1,
    limit = 50,
    sortBy = 'invoiceDate',
    sortOrder = 'desc',
    member,
    status,
    fromDate,
    toDate,
  } = options;

  const query = { ...filters };

  if (member) query.member = member;
  if (status) query.status = status;

  if (fromDate || toDate) {
    query.invoiceDate = {};
    if (fromDate) query.invoiceDate.$gte = new Date(fromDate);
    if (toDate) query.invoiceDate.$lte = new Date(toDate);
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

  const [invoices, total] = await Promise.all([
    Invoice.find(query)
      .populate('member', 'firstName lastName memberCode email phone')
      .populate('membership', 'membershipNumber startDate endDate status')
      .sort(sort)
      .skip(skip)
      .limit(limitNum),
    Invoice.countDocuments(query),
  ]);

  return {
    invoices,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  };
}

/**
 * Get invoice by ID
 */
async function getInvoiceById(invoiceId) {
  const invoice = await Invoice.findById(invoiceId)
    .populate('member', 'firstName lastName memberCode email phone address')
    .populate({
      path: 'membership',
      populate: { path: 'plan', select: 'planName duration' },
    });

  if (!invoice) {
    throw new ApiError(404, 'Invoice not found');
  }

  return invoice;
}

/**
 * Get invoice by invoice number
 */
async function getInvoiceByNumber(invoiceNumber) {
  const invoice = await Invoice.findOne({ invoiceNumber }).populate(
    'member',
    'firstName lastName memberCode email phone address'
  );

  if (!invoice) {
    throw new ApiError(404, 'Invoice not found');
  }

  return invoice;
}

/**
 * Update invoice
 */
async function updateInvoice(invoiceId, updateData) {
  const invoice = await Invoice.findById(invoiceId);

  if (!invoice) {
    throw new ApiError(404, 'Invoice not found');
  }

  if (invoice.status === 'PAID') {
    throw new ApiError(400, 'Cannot update a paid invoice');
  }

  Object.assign(invoice, updateData);
  await invoice.save();

  return invoice.populate('member');
}

/**
 * Record payment on invoice — enforces partial payment rule (never marks PAID on partial payment)
 */
async function markAsPaid(invoiceId, paymentData, actorUser) {
  const invoice = await Invoice.findById(invoiceId);

  if (!invoice) {
    throw new ApiError(404, 'Invoice not found');
  }

  if (invoice.status === 'PAID') {
    throw new ApiError(400, 'Invoice is already fully paid');
  }

  if (invoice.status === 'CANCELLED') {
    throw new ApiError(400, 'Cannot pay a cancelled invoice');
  }

  const remaining = Math.max(0, (invoice.totalAmount || 0) - (invoice.paidAmount || 0));
  const amountToPay = paymentData.paidAmount !== undefined
    ? Number(paymentData.paidAmount)
    : remaining;

  if (amountToPay <= 0) {
    throw new ApiError(400, 'Payment amount must be greater than zero');
  }

  const newPaidTotal = Math.min(invoice.totalAmount, (invoice.paidAmount || 0) + amountToPay);
  invoice.paidAmount = newPaidTotal;
  invoice.paymentMode = paymentData.paymentMode || invoice.paymentMode || 'CASH';
  invoice.transactionId = paymentData.transactionId || invoice.transactionId;

  if (newPaidTotal >= invoice.totalAmount) {
    invoice.status = 'PAID';
    invoice.paidDate = paymentData.paidDate || new Date();
  } else {
    invoice.status = 'PARTIALLY_PAID';
  }

  await invoice.save();

  // Also create payment record & update membership if linked
  await GymPayment.create({
    member: invoice.member,
    membership: invoice.membership,
    invoice: invoice._id,
    amount: amountToPay,
    paymentDate: paymentData.paidDate || new Date(),
    paymentMode: invoice.paymentMode,
    paymentType: newPaidTotal >= invoice.totalAmount ? 'REMAINING_BALANCE' : 'PARTIAL',
    transactionId: paymentData.transactionId,
    status: 'SUCCESS',
    recordedBy: actorUser?._id,
    notes: `Payment towards invoice ${invoice.invoiceNumber}`,
  });

  if (invoice.membership) {
    const membership = await Membership.findById(invoice.membership);
    if (membership) {
      membership.paidAmount = Math.min(membership.totalAmount, (membership.paidAmount || 0) + amountToPay);
      membership.balanceAmount = Math.max(0, membership.totalAmount - membership.paidAmount);
      membership.isPaid = membership.paidAmount >= membership.totalAmount;
      if (membership.isPaid) {
        membership.paymentDate = new Date();
        if (membership.status === 'PENDING') membership.status = 'ACTIVE';
      }
      await membership.save();
    }
  }

  return getInvoiceById(invoice._id);
}

async function cancelInvoice(invoiceId, reason) {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) throw new ApiError(404, 'Invoice not found');
  if (invoice.status === 'PAID') throw new ApiError(400, 'Cannot cancel a paid invoice');

  invoice.status = 'CANCELLED';
  invoice.notes = reason ? `Cancelled: ${reason}` : 'Cancelled';
  await invoice.save();

  return invoice.populate('member');
}

async function sendInvoice(invoiceId) {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) throw new ApiError(404, 'Invoice not found');
  if (invoice.status === 'DRAFT') {
    invoice.status = 'SENT';
  }
  await invoice.save();
  return invoice.populate('member');
}

async function deleteInvoice(invoiceId) {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) throw new ApiError(404, 'Invoice not found');
  if (invoice.status === 'PAID') throw new ApiError(400, 'Cannot delete a paid invoice');
  await invoice.deleteOne();
  return invoice;
}

async function getOverdueInvoices() {
  const today = new Date();
  return Invoice.find({
    status: { $in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] },
    dueDate: { $lt: today },
    pendingAmount: { $gt: 0 },
  })
    .populate('member', 'firstName lastName memberCode email phone')
    .sort({ dueDate: 1 });
}

async function getMemberInvoices(memberId, options = {}) {
  const { status, limit = 50 } = options;
  const query = { member: memberId };
  if (status) query.status = status;

  return Invoice.find(query)
    .populate('member', 'firstName lastName memberCode email phone')
    .populate('membership', 'membershipNumber startDate endDate status')
    .sort({ invoiceDate: -1 })
    .limit(parseInt(limit, 10) || 50);
}

async function getInvoiceStatistics(filters = {}) {
  const { fromDate, toDate } = filters;
  const query = {};
  if (fromDate || toDate) {
    query.invoiceDate = {};
    if (fromDate) query.invoiceDate.$gte = new Date(fromDate);
    if (toDate) query.invoiceDate.$lte = new Date(toDate);
  }

  const [stats, totalInvoices, totalRevenue, pendingRevenue] = await Promise.all([
    Invoice.aggregate([
      { $match: query },
      { $group: { _id: '$status', count: { $sum: 1 }, totalAmount: { $sum: '$totalAmount' } } },
    ]),
    Invoice.countDocuments(query),
    Invoice.aggregate([
      { $match: { ...query, status: { $in: ['PAID', 'PARTIALLY_PAID'] } } },
      { $group: { _id: null, total: { $sum: '$paidAmount' } } },
    ]),
    Invoice.aggregate([
      { $match: { ...query, status: { $in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] } } },
      { $group: { _id: null, total: { $sum: '$pendingAmount' } } },
    ]),
  ]);

  return {
    totalInvoices,
    totalRevenue: totalRevenue[0]?.total || 0,
    pendingRevenue: pendingRevenue[0]?.total || 0,
    byStatus: stats,
  };
}

async function generateInvoicePdf(invoiceId) {
  const invoice = await getInvoiceById(invoiceId);
  const settings = (await GymSettings.findOne({ key: 'DEFAULT' }).lean()) || {};
  const pdfBuffer = await generateInvoicePdfBuffer(invoice.toObject({ virtuals: true }), settings);
  return { invoice, pdfBuffer };
}

module.exports = {
  createInvoice,
  getInvoices,
  getInvoiceById,
  getInvoiceByNumber,
  updateInvoice,
  markAsPaid,
  cancelInvoice,
  sendInvoice,
  deleteInvoice,
  getOverdueInvoices,
  getMemberInvoices,
  getInvoiceStatistics,
  generateInvoicePdf,
};
