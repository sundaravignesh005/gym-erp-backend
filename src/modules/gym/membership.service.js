const Membership = require('./membership.model');
const Member = require('./member.model');
const MembershipPlan = require('./membershipPlan.model');
const Invoice = require('./invoice.model');
const GymPayment = require('./payment.model');
const GymSettings = require('./gymSettings.model');
const Notification = require('./notification.model');
const ApiError = require('../../utils/ApiError');

function calculateEndDate(startDate, duration) {
  const endDate = new Date(startDate);
  const val = Number(duration?.value || 1);
  if (duration?.unit === 'DAYS') {
    endDate.setDate(endDate.getDate() + val);
  } else if (duration?.unit === 'MONTHS') {
    endDate.setMonth(endDate.getMonth() + val);
  } else if (duration?.unit === 'YEARS') {
    endDate.setFullYear(endDate.getFullYear() + val);
  }
  return endDate;
}

async function getMemberships(filters = {}, options = {}) {
  const { search, status, member, fromDate, toDate } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;

  const query = {};
  if (search) {
    query.membershipNumber = { $regex: search, $options: 'i' };
  }
  if (status) query.status = status;
  if (member) query.member = member;
  if (fromDate || toDate) {
    query.startDate = {};
    if (fromDate) query.startDate.$gte = new Date(fromDate);
    if (toDate) query.startDate.$lte = new Date(toDate);
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [memberships, total] = await Promise.all([
    Membership.find(query)
      .populate('member', 'memberCode firstName lastName email phone')
      .populate('plan', 'planCode planName price duration registrationFee')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean({ virtuals: true }),
    Membership.countDocuments(query),
  ]);

  return {
    memberships,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
}

async function getMembershipById(id) {
  const membership = await Membership.findById(id)
    .populate('member')
    .populate('plan')
    .lean({ virtuals: true });
  if (!membership) throw new ApiError(404, 'Membership not found');
  return membership;
}

async function createMembership(data, actorUser) {
  const member = await Member.findById(data.member);
  if (!member) throw new ApiError(404, 'Member not found');

  const plan = await MembershipPlan.findById(data.plan);
  if (!plan) throw new ApiError(404, 'Plan not found');

  const settings = (await GymSettings.findOne({ key: 'DEFAULT' }).lean()) || {};
  const startDate = data.startDate ? new Date(data.startDate) : new Date();
  const endDate = calculateEndDate(startDate, plan.duration);

  const registrationFee = data.registrationFee !== undefined ? Number(data.registrationFee) : Number(plan.registrationFee || 0);
  const discount = Math.max(0, Number(data.discount || 0));
  const taxRate = data.taxRate !== undefined ? Number(data.taxRate) : Number(settings.defaultTaxRate ?? 0);
  const subtotal = plan.price + registrationFee;
  const taxable = Math.max(0, subtotal - discount);
  const taxAmount = parseFloat(((taxable * taxRate) / 100).toFixed(2));
  const totalAmount = parseFloat((taxable + taxAmount).toFixed(2));
  const paidAmount = Math.min(totalAmount, Math.max(0, Number(data.paidAmount || 0)));
  const balanceAmount = parseFloat(Math.max(0, totalAmount - paidAmount).toFixed(2));

  const status = data.status || (paidAmount >= totalAmount || (paidAmount > 0 && settings.activateOnPartialPayment !== false) ? 'ACTIVE' : 'PENDING');

  const membership = new Membership({
    ...data,
    startDate,
    endDate,
    status,
    amount: plan.price,
    registrationFee,
    discount,
    taxRate,
    taxAmount,
    totalAmount,
    paidAmount,
    balanceAmount,
    isPaid: paidAmount >= totalAmount,
    paymentDate: paidAmount > 0 ? new Date() : undefined,
  });

  await membership.save();

  // Create invoice for this membership
  const items = [
    {
      description: `${plan.planName} (${plan.duration.value} ${plan.duration.unit})`,
      itemType: 'MEMBERSHIP',
      relatedId: membership._id,
      quantity: 1,
      unitPrice: plan.price,
      amount: plan.price,
    },
  ];
  if (registrationFee > 0) {
    items.push({
      description: 'Registration Fee',
      itemType: 'REGISTRATION_FEE',
      relatedId: membership._id,
      quantity: 1,
      unitPrice: registrationFee,
      amount: registrationFee,
    });
  }

  const invoice = await Invoice.create({
    member: member._id,
    membership: membership._id,
    planName: plan.planName,
    membershipDuration: `${plan.duration.value} ${plan.duration.unit}`,
    startDate,
    expiryDate: endDate,
    registrationFee,
    membershipAmount: plan.price,
    invoiceDate: new Date(),
    dueDate: balanceAmount > 0 ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) : new Date(),
    items,
    taxRate,
    discount,
    status: paidAmount >= totalAmount ? 'PAID' : paidAmount > 0 ? 'PARTIALLY_PAID' : 'SENT',
    paidAmount,
    paidDate: paidAmount > 0 ? new Date() : undefined,
    paymentMode: paidAmount > 0 ? (data.paymentMode || 'CASH') : undefined,
  });

  if (paidAmount > 0) {
    await GymPayment.create({
      member: member._id,
      membership: membership._id,
      invoice: invoice._id,
      amount: paidAmount,
      paymentDate: new Date(),
      paymentMode: data.paymentMode || 'CASH',
      paymentType: paidAmount >= totalAmount ? 'FULL' : 'PARTIAL',
      status: 'SUCCESS',
      recordedBy: actorUser?._id,
      notes: `Payment for membership ${membership.membershipNumber}`,
    });
  }

  return getMembershipById(membership._id);
}

async function updateMembership(id, data) {
  const membership = await Membership.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!membership) throw new ApiError(404, 'Membership not found');
  return getMembershipById(membership._id);
}

async function freezeMembership(id, reason) {
  const membership = await Membership.findById(id);
  if (!membership) throw new ApiError(404, 'Membership not found');
  if (membership.status !== 'ACTIVE') {
    throw new ApiError(400, 'Only ACTIVE memberships can be frozen');
  }
  membership.status = 'FROZEN';
  membership.freezeHistory.push({ frozenAt: new Date(), reason: reason || 'Member request' });
  await membership.save();
  return getMembershipById(membership._id);
}

async function unfreezeMembership(id) {
  const membership = await Membership.findById(id);
  if (!membership) throw new ApiError(404, 'Membership not found');
  if (membership.status !== 'FROZEN') {
    throw new ApiError(400, 'Membership is not frozen');
  }
  const lastFreeze = membership.freezeHistory[membership.freezeHistory.length - 1];
  if (lastFreeze && !lastFreeze.unfrozenAt) {
    lastFreeze.unfrozenAt = new Date();
    const frozenDays = Math.max(0, Math.floor((lastFreeze.unfrozenAt - new Date(lastFreeze.frozenAt)) / (1000 * 60 * 60 * 24)));
    if (frozenDays > 0) {
      const extended = new Date(membership.endDate);
      extended.setDate(extended.getDate() + frozenDays);
      membership.endDate = extended;
    }
  }
  membership.status = 'ACTIVE';
  await membership.save();
  return getMembershipById(membership._id);
}

async function renewMembership(id, data, actorUser) {
  const oldMembership = await Membership.findById(id);
  if (!oldMembership) throw new ApiError(404, 'Membership not found');

  const plan = await MembershipPlan.findById(data.planId || data.plan || oldMembership.plan);
  if (!plan) throw new ApiError(404, 'Plan not found');

  const settings = (await GymSettings.findOne({ key: 'DEFAULT' }).lean()) || {};
  const startDate = data.startDate ? new Date(data.startDate) : new Date();
  const endDate = calculateEndDate(startDate, plan.duration);

  const discount = Math.max(0, Number(data.discount || 0));
  const taxRate = data.taxRate !== undefined ? Number(data.taxRate) : Number(settings.defaultTaxRate ?? 0);
  const taxable = Math.max(0, plan.price - discount);
  const taxAmount = parseFloat(((taxable * taxRate) / 100).toFixed(2));
  const totalAmount = parseFloat((taxable + taxAmount).toFixed(2));
  const paidAmount = Math.min(totalAmount, Math.max(0, Number(data.paidAmount ?? totalAmount)));
  const balanceAmount = parseFloat(Math.max(0, totalAmount - paidAmount).toFixed(2));

  const newMembership = new Membership({
    member: oldMembership.member,
    plan: plan._id,
    startDate,
    endDate,
    status: paidAmount >= totalAmount || (paidAmount > 0 && settings.activateOnPartialPayment !== false) ? 'ACTIVE' : 'PENDING',
    amount: plan.price,
    registrationFee: 0,
    discount,
    taxRate,
    taxAmount,
    totalAmount,
    paidAmount,
    balanceAmount,
    isPaid: paidAmount >= totalAmount,
    paymentDate: paidAmount > 0 ? new Date() : undefined,
    renewalCount: (oldMembership.renewalCount || 0) + 1,
    notes: data.notes || `Renewed from ${oldMembership.membershipNumber}`,
  });

  await newMembership.save();

  oldMembership.status = 'EXPIRED';
  await oldMembership.save();

  const invoice = await Invoice.create({
    member: oldMembership.member,
    membership: newMembership._id,
    planName: plan.planName,
    membershipDuration: `${plan.duration.value} ${plan.duration.unit}`,
    startDate,
    expiryDate: endDate,
    registrationFee: 0,
    membershipAmount: plan.price,
    invoiceDate: new Date(),
    dueDate: balanceAmount > 0 ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) : new Date(),
    items: [
      {
        description: `Renewal: ${plan.planName} (${plan.duration.value} ${plan.duration.unit})`,
        itemType: 'MEMBERSHIP',
        relatedId: newMembership._id,
        quantity: 1,
        unitPrice: plan.price,
        amount: plan.price,
      },
    ],
    taxRate,
    discount,
    status: paidAmount >= totalAmount ? 'PAID' : paidAmount > 0 ? 'PARTIALLY_PAID' : 'SENT',
    paidAmount,
    paidDate: paidAmount > 0 ? new Date() : undefined,
    paymentMode: paidAmount > 0 ? (data.paymentMode || 'CASH') : undefined,
  });

  if (paidAmount > 0) {
    await GymPayment.create({
      member: oldMembership.member,
      membership: newMembership._id,
      invoice: invoice._id,
      amount: paidAmount,
      paymentDate: new Date(),
      paymentMode: data.paymentMode || 'CASH',
      paymentType: paidAmount >= totalAmount ? 'FULL' : 'PARTIAL',
      status: 'SUCCESS',
      recordedBy: actorUser?._id,
      notes: `Renewal payment for ${newMembership.membershipNumber}`,
    });
  }

  // Send WhatsApp membership renewal notification
  try {
    const whatsappService = require('./whatsappNotification.service');
    await whatsappService.sendMembershipRenewalMessage(
      oldMembership.member,
      newMembership.membershipNumber,
      endDate,
      totalAmount
    );
  } catch (err) {
    console.warn('[renewMembership] WhatsApp notification failed:', err.message);
  }

  return getMembershipById(newMembership._id);
}

async function sendExpiryNotifications(days = 7) {
  const now = new Date();
  const cutoff = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const expiring = await Membership.find({
    status: 'ACTIVE',
    endDate: { $gte: now, $lte: cutoff },
  })
    .populate('member', 'firstName lastName')
    .populate('plan', 'planName')
    .lean();

  if (expiring.length === 0) return { sentCount: 0 };

  // Send WhatsApp expiry reminders
  const whatsappService = require('./whatsappNotification.service');
  for (const membership of expiring) {
    try {
      const daysRemaining = Math.ceil((new Date(membership.endDate) - now) / (1000 * 60 * 60 * 24));
      await whatsappService.sendMembershipExpiryMessage(
        membership.member._id,
        membership.membershipNumber,
        membership.endDate,
        daysRemaining
      );
    } catch (err) {
      console.warn(`[sendExpiryNotifications] WhatsApp failed for ${membership.membershipNumber}:`, err.message);
    }
  }

  const notifications = expiring.map((m) => ({
    recipient: m.member._id,
    recipientModel: 'Member',
    type: 'MEMBERSHIP_EXPIRY',
    title: 'Membership Expiring Soon',
    message: `Your ${m.plan?.planName || 'Gym'} membership (${m.membershipNumber}) expires on ${new Date(m.endDate).toLocaleDateString()}. Renew now to avoid interruption.`,
    priority: 'HIGH',
    relatedModel: 'Membership',
    relatedId: m._id,
    actionUrl: '/member/renewals',
  }));

  await Notification.insertMany(notifications);
  return { sentCount: notifications.length };
}

async function getMembershipStats() {
  const [total, byStatus, expiringSoon] = await Promise.all([
    Membership.countDocuments(),
    Membership.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Membership.countDocuments({
      status: 'ACTIVE',
      endDate: { $gte: new Date(), $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
    }),
  ]);

  return {
    totalMemberships: total,
    byStatus: byStatus.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {}),
    expiringSoon,
  };
}

module.exports = {
  getMemberships,
  getMembershipById,
  createMembership,
  updateMembership,
  freezeMembership,
  unfreezeMembership,
  renewMembership,
  sendExpiryNotifications,
  getMembershipStats,
};
