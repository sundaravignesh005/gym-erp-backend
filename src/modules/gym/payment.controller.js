const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const GymPayment = require('./payment.model');
const Membership = require('./membership.model');
const Invoice = require('./invoice.model');
const ApiError = require('../../utils/ApiError');
const { recordAudit } = require('../../middleware/auth.middleware');

exports.getPayments = asyncHandler(async (req, res) => {
  const { member, membership, invoice, status, paymentMode } = req.query;
  const query = {};

  if (req.user.role === 'MEMBER') {
    if (!req.user.linkedMember) throw new ApiError(403, 'Member profile not linked');
    query.member = req.user.linkedMember;
  } else if (member) {
    query.member = member;
  }

  if (membership) query.membership = membership;
  if (invoice) query.invoice = invoice;
  if (status) query.status = status;
  if (paymentMode) query.paymentMode = paymentMode;

  const payments = await GymPayment.find(query)
    .populate('member', 'memberCode firstName lastName email phone')
    .populate('membership', 'membershipNumber totalAmount paidAmount balanceAmount status')
    .populate('invoice', 'invoiceNumber totalAmount paidAmount pendingAmount status')
    .sort({ paymentDate: -1 })
    .lean();

  success(res, { data: payments, message: 'Payments retrieved successfully' });
});

exports.createPayment = asyncHandler(async (req, res) => {
  const payload = { ...req.body, recordedBy: req.user?._id };
  if (!payload.member) throw new ApiError(400, 'Member is required');
  if (!payload.amount || Number(payload.amount) <= 0) {
    throw new ApiError(400, 'Payment amount must be greater than zero');
  }

  const payment = new GymPayment(payload);
  await payment.save();

  const isRefund = payment.paymentType === 'REFUND';
  const delta = isRefund ? -Number(payment.amount) : Number(payment.amount);

  // Update linked membership paid amount & balance
  if (payment.membership && payment.status === 'SUCCESS') {
    const membership = await Membership.findById(payment.membership);
    if (membership) {
      membership.paidAmount = Math.max(0, (membership.paidAmount || 0) + delta);
      membership.balanceAmount = Math.max(0, (membership.totalAmount || 0) - membership.paidAmount);
      membership.isPaid = membership.paidAmount >= membership.totalAmount;
      if (membership.isPaid) {
        membership.paymentDate = payment.paymentDate;
        if (membership.status === 'PENDING') membership.status = 'ACTIVE';
      }
      await membership.save();
    }
  }

  // Update linked invoice — NEVER mark as PAID on partial payment!
  if (payment.invoice && payment.status === 'SUCCESS') {
    const invoice = await Invoice.findById(payment.invoice);
    if (invoice) {
      invoice.paidAmount = Math.max(0, (invoice.paidAmount || 0) + delta);
      invoice.paymentMode = payment.paymentMode;
      invoice.transactionId = payment.transactionId || invoice.transactionId;
      if (invoice.paidAmount >= invoice.totalAmount) {
        invoice.status = 'PAID';
        invoice.paidDate = payment.paymentDate;
      } else if (invoice.paidAmount > 0) {
        invoice.status = 'PARTIALLY_PAID';
      } else {
        invoice.status = 'SENT';
      }
      await invoice.save();
    }
  }

  await recordAudit(req, {
    action: 'RECORD_PAYMENT',
    resourceType: 'GymPayment',
    resourceId: payment._id,
    details: { paymentNumber: payment.paymentNumber, amount: payment.amount, paymentType: payment.paymentType },
  });

  // Send WhatsApp payment success notification
  if (payment.status === 'SUCCESS' && !isRefund) {
    try {
      const whatsappService = require('./whatsappNotification.service');
      await whatsappService.sendPaymentSuccessMessage(
        payment.member,
        payment.paymentNumber,
        payment.amount
      );
    } catch (err) {
      console.warn('[createPayment] WhatsApp notification failed:', err.message);
    }
  }

  const populated = await GymPayment.findById(payment._id)
    .populate('member', 'memberCode firstName lastName email phone')
    .populate('membership', 'membershipNumber totalAmount paidAmount balanceAmount status')
    .populate('invoice', 'invoiceNumber totalAmount paidAmount pendingAmount status')
    .lean();

  success(res, { data: populated, message: 'Payment recorded successfully', statusCode: 201 });
});
