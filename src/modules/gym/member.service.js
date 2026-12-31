const Member = require('./member.model');
const Membership = require('./membership.model');
const MembershipPlan = require('./membershipPlan.model');
const Invoice = require('./invoice.model');
const GymPayment = require('./payment.model');
const GymSettings = require('./gymSettings.model');
const CrmLead = require('./crmLead.model');
const FitnessAssessment = require('./fitnessAssessment.model');
const User = require('../auth/user.model');
const authService = require('../auth/auth.service');
const ApiError = require('../../utils/ApiError');

function calculateEndDate(startDate, duration) {
  const end = new Date(startDate);
  const value = Number(duration?.value || 1);
  const unit = duration?.unit || 'MONTHS';
  if (unit === 'DAYS') {
    end.setDate(end.getDate() + value);
  } else if (unit === 'MONTHS') {
    end.setMonth(end.getMonth() + value);
  } else if (unit === 'YEARS') {
    end.setFullYear(end.getFullYear() + value);
  }
  return end;
}

async function getMembers(filters = {}, options = {}) {
  const { search, status, assignedTrainer, branch, fromDate, toDate } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;

  const query = {};
  if (search) {
    query.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { memberCode: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }
  if (status) query.status = status;
  if (assignedTrainer) query.assignedTrainer = assignedTrainer;
  if (branch) query.branch = branch;
  if (fromDate || toDate) {
    query.joiningDate = {};
    if (fromDate) query.joiningDate.$gte = new Date(fromDate);
    if (toDate) query.joiningDate.$lte = new Date(toDate);
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [members, total] = await Promise.all([
    Member.find(query)
      .populate('assignedTrainer', 'trainerCode firstName lastName email phone')
      .populate('user', 'userCode email status lastLoginAt')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean({ virtuals: true }),
    Member.countDocuments(query),
  ]);

  return {
    members,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
}

async function getMemberById(id) {
  const member = await Member.findById(id)
    .populate('assignedTrainer', 'trainerCode firstName lastName email phone specialization experience')
    .populate('user', 'userCode email role status lastLoginAt')
    .lean({ virtuals: true });
  if (!member) throw new ApiError(404, 'Member not found');
  return member;
}

async function createMember(data) {
  const email = data.email?.toLowerCase().trim();
  const phone = data.phone?.trim();
  if (email) {
    const dupEmail = await Member.findOne({ email });
    if (dupEmail) throw new ApiError(409, `A member with email ${email} already exists (${dupEmail.memberCode})`);
  }
  if (phone) {
    const dupPhone = await Member.findOne({ phone });
    if (dupPhone) throw new ApiError(409, `A member with phone ${phone} already exists (${dupPhone.memberCode})`);
  }

  const member = new Member(data);
  await member.save();
  return member.toObject({ virtuals: true });
}

/**
 * Full real-world member registration workflow:
 * 1. Duplicate check (email & phone)
 * 2. Create Member with unique MEM code
 * 3. Create Member login account
 * 4. Create Membership record (if planId selected)
 * 5. Generate Invoice & record Payment (if amountPaid > 0)
 * 6. Create initial FitnessAssessment (non-blocking)
 * 7. Mark CRM Lead as CONVERTED (if leadId supplied)
 */
async function registerMember(payload, actorUser) {
  // Normalize name
  let firstName = payload.firstName?.trim();
  let lastName = payload.lastName?.trim();
  if (!firstName && payload.fullName) {
    const parts = payload.fullName.trim().split(/\s+/);
    firstName = parts[0];
    lastName = parts.slice(1).join(' ') || '-';
  }
  if (!firstName || !lastName) {
    throw new ApiError(400, 'Full name (first and last name) is required');
  }

  const email = payload.email?.toLowerCase().trim();
  const phone = payload.phone?.trim();
  if (!email || !phone) {
    throw new ApiError(400, 'Email and phone number are required');
  }

  // Prevent duplicate registrations
  const [dupMemberEmail, dupMemberPhone, dupUserEmail] = await Promise.all([
    Member.findOne({ email }).lean(),
    Member.findOne({ phone }).lean(),
    User.findOne({ email }).lean(),
  ]);

  if (dupMemberEmail) {
    throw new ApiError(409, `Member already exists with email ${email} (${dupMemberEmail.memberCode})`);
  }
  if (dupMemberPhone) {
    throw new ApiError(409, `Member already exists with phone ${phone} (${dupMemberPhone.memberCode})`);
  }
  if (dupUserEmail) {
    throw new ApiError(409, `A user account already exists with email ${email}`);
  }

  const settings = (await GymSettings.findOne({ key: 'DEFAULT' }).lean()) || {};

  // 1. Save member information
  const memberData = {
    firstName,
    lastName,
    email,
    phone,
    whatsappNumber: payload.whatsappNumber?.trim() || undefined,
    whatsappConsent: payload.whatsappConsent === true,
    dateOfBirth: payload.dateOfBirth || undefined,
    gender: payload.gender || undefined,
    address: payload.address || undefined,
    emergencyContact: payload.emergencyContact || undefined,
    joiningDate: payload.startDate ? new Date(payload.startDate) : new Date(),
    bloodGroup: payload.bloodGroup || undefined,
    medicalConditions: payload.medicalConditions || undefined,
    assignedTrainer: payload.assignedTrainer || undefined,
    fitnessProfile: payload.fitnessProfile || undefined,
    healthMetrics: payload.healthMetrics || undefined,
    convertedFromLead: payload.leadId || undefined,
    branch: payload.branch || 'Main Branch',
    notes: payload.notes || undefined,
    status: 'ACTIVE',
  };

  const member = new Member(memberData);
  await member.save();

  // 2. Create Member login account automatically
  const account = await authService.createUserAccount({
    name: `${member.firstName} ${member.lastName}`,
    email: member.email,
    phone: member.phone,
    password: payload.password || undefined,
    role: 'MEMBER',
    linkedMember: member._id,
    branch: member.branch,
    mustChangePassword: true,
  });

  member.user = account.user._id;
  await member.save();

  // 3. Create Initial Assessment (preserving existing workflow)
  let assessment = null;
  try {
    assessment = await FitnessAssessment.create({
      member: member._id,
      trainer: payload.assignedTrainer || null,
      date: new Date(),
      type: 'INITIAL',
      measurements: {
        height: payload.healthMetrics?.heightCm || null,
        weight: payload.healthMetrics?.weightKg || null,
        bmi: member.healthMetrics?.bmi || null,
      },
      fitnessGoals: payload.fitnessProfile?.fitnessGoals || [],
      currentFitnessLevel: payload.fitnessProfile?.fitnessLevel || 'BEGINNER',
      trainerNotes: 'Auto-generated during member registration.',
      nextAssessmentDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
  } catch (err) {
    console.warn('[registerMember] Assessment creation skipped:', err.message);
  }

  let membership = null;
  let invoice = null;
  let payment = null;

  // 4. Create Membership + Invoice + Payment if plan selected
  const planId = payload.planId || payload.plan;
  if (planId) {
    const plan = await MembershipPlan.findById(planId);
    if (!plan) throw new ApiError(404, 'Selected membership plan not found');

    const startDate = payload.startDate ? new Date(payload.startDate) : new Date();
    const endDate = calculateEndDate(startDate, plan.duration);

    const membershipAmount = Number(plan.price) || 0;
    const registrationFee = payload.registrationFee !== undefined && payload.registrationFee !== ''
      ? Number(payload.registrationFee)
      : Number(plan.registrationFee || 0);
    const discount = Math.max(0, Number(payload.discount || 0));
    const taxRate = payload.taxRate !== undefined && payload.taxRate !== ''
      ? Number(payload.taxRate)
      : Number(settings.defaultTaxRate ?? 0);

    const subtotal = membershipAmount + registrationFee;
    const taxable = Math.max(0, subtotal - discount);
    const taxAmount = parseFloat(((taxable * taxRate) / 100).toFixed(2));
    const totalAmount = parseFloat((taxable + taxAmount).toFixed(2));
    const amountPaid = Math.min(totalAmount, Math.max(0, Number(payload.amountPaid || 0)));
    const balanceAmount = parseFloat(Math.max(0, totalAmount - amountPaid).toFixed(2));

    let membershipStatus = 'PENDING';
    if (amountPaid >= totalAmount) {
      membershipStatus = 'ACTIVE';
    } else if (amountPaid > 0 && settings.activateOnPartialPayment !== false) {
      membershipStatus = 'ACTIVE';
    }

    membership = await Membership.create({
      member: member._id,
      plan: plan._id,
      startDate,
      endDate,
      status: membershipStatus,
      amount: membershipAmount,
      registrationFee,
      discount,
      taxRate,
      taxAmount,
      totalAmount,
      isPaid: amountPaid >= totalAmount,
      paidAmount: amountPaid,
      balanceAmount,
      paymentDate: amountPaid > 0 ? new Date() : undefined,
      branch: member.branch,
      notes: payload.notes,
    });

    const invoiceItems = [
      {
        description: `${plan.planName} (${plan.duration.value} ${plan.duration.unit})`,
        itemType: 'MEMBERSHIP',
        relatedId: membership._id,
        quantity: 1,
        unitPrice: membershipAmount,
        amount: membershipAmount,
      },
    ];
    if (registrationFee > 0) {
      invoiceItems.push({
        description: 'Registration Fee',
        itemType: 'REGISTRATION_FEE',
        relatedId: membership._id,
        quantity: 1,
        unitPrice: registrationFee,
        amount: registrationFee,
      });
    }

    const paymentMode = payload.paymentMethod || payload.paymentMode || 'CASH';

    invoice = await Invoice.create({
      member: member._id,
      membership: membership._id,
      planName: plan.planName,
      membershipDuration: `${plan.duration.value} ${plan.duration.unit}`,
      startDate,
      expiryDate: endDate,
      registrationFee,
      membershipAmount,
      invoiceDate: new Date(),
      dueDate: balanceAmount > 0 ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) : new Date(),
      items: invoiceItems,
      taxRate,
      discount,
      discountReason: discount > 0 ? 'Registration Discount' : undefined,
      status: amountPaid >= totalAmount ? 'PAID' : amountPaid > 0 ? 'PARTIALLY_PAID' : 'SENT',
      paidAmount: amountPaid,
      paidDate: amountPaid > 0 ? new Date() : undefined,
      paymentMode: amountPaid > 0 ? paymentMode : undefined,
      transactionId: payload.transactionId || undefined,
      branch: member.branch,
      notes: payload.notes,
    });

    if (amountPaid > 0) {
      payment = await GymPayment.create({
        member: member._id,
        membership: membership._id,
        invoice: invoice._id,
        amount: amountPaid,
        paymentDate: new Date(),
        paymentMode,
        paymentType: amountPaid >= totalAmount ? 'FULL' : (payload.paymentType || 'PARTIAL'),
        transactionId: payload.transactionId || undefined,
        status: 'SUCCESS',
        recordedBy: actorUser?._id,
        branch: member.branch,
        notes: payload.notes || `Registration payment for ${plan.planName}`,
      });
    }
  }

  // 5. Convert CRM lead if leadId provided
  if (payload.leadId) {
    const lead = await CrmLead.findById(payload.leadId);
    if (lead) {
      lead.stage = 'CONVERTED';
      lead.convertedMember = member._id;
      lead.convertedAt = new Date();
      lead.communicationHistory.push({
        date: new Date(),
        channel: 'NOTE',
        summary: `Converted to member ${member.memberCode}`,
        loggedBy: actorUser?._id,
        loggedByName: actorUser?.name || 'System',
      });
      await lead.save();
    }
  }

  // 6. Send WhatsApp welcome message
  try {
    const whatsappService = require('./whatsappNotification.service');
    await whatsappService.sendWelcomeMessage(member._id);
  } catch (err) {
    console.warn('[registerMember] WhatsApp welcome message failed:', err.message);
  }

  return {
    member: await getMemberById(member._id),
    membership,
    invoice,
    payment,
    assessment,
    loginCredentials: {
      email: account.user.email,
      temporaryPassword: account.generatedPassword || '(custom password set)',
    },
  };
}

async function updateMember(id, data) {
  const oldMember = await Member.findById(id);
  if (!oldMember) throw new ApiError(404, 'Member not found');
  
  const trainerChanged = data.assignedTrainer && String(oldMember.assignedTrainer) !== String(data.assignedTrainer);
  
  const member = await Member.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!member) throw new ApiError(404, 'Member not found');

  if (member.user) {
    const userUpdates = {};
    if (data.firstName || data.lastName) {
      userUpdates.name = `${member.firstName} ${member.lastName}`;
    }
    if (data.phone) userUpdates.phone = member.phone;
    if (data.whatsappNumber) userUpdates.whatsappNumber = member.whatsappNumber;
    if (data.whatsappConsent !== undefined) userUpdates.whatsappConsent = data.whatsappConsent;
    if (data.status) userUpdates.status = data.status;
    if (Object.keys(userUpdates).length > 0) {
      await User.findByIdAndUpdate(member.user, userUpdates);
    }
  }

  // Send WhatsApp notification if trainer assigned/changed
  if (trainerChanged && data.assignedTrainer) {
    try {
      const Trainer = require('./trainer.model');
      const trainer = await Trainer.findById(data.assignedTrainer);
      if (trainer) {
        const whatsappService = require('./whatsappNotification.service');
        await whatsappService.sendTrainerAssignmentMessage(
          member._id,
          `${trainer.firstName} ${trainer.lastName}`
        );
      }
    } catch (err) {
      console.warn('[updateMember] WhatsApp trainer assignment notification failed:', err.message);
    }
  }

  return getMemberById(member._id);
}

async function deleteMember(id) {
  const member = await Member.findById(id);
  if (!member) throw new ApiError(404, 'Member not found');

  member.status = 'INACTIVE';
  await member.save();
  if (member.user) {
    await User.findByIdAndUpdate(member.user, { status: 'INACTIVE' });
  }
  return { deleted: true };
}

async function createMemberLogin(id, customPassword) {
  const member = await Member.findById(id);
  if (!member) throw new ApiError(404, 'Member not found');
  if (member.user) {
    const existing = await User.findById(member.user);
    if (existing) {
      throw new ApiError(409, 'Login account already exists for this member');
    }
  }

  const account = await authService.createUserAccount({
    name: `${member.firstName} ${member.lastName}`,
    email: member.email,
    phone: member.phone,
    password: customPassword || undefined,
    role: 'MEMBER',
    linkedMember: member._id,
    branch: member.branch,
    mustChangePassword: true,
  });

  member.user = account.user._id;
  await member.save();

  return {
    user: account.user,
    temporaryPassword: account.generatedPassword || '(custom password set)',
  };
}

async function getMemberStats() {
  const [total, byStatus] = await Promise.all([
    Member.countDocuments(),
    Member.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  return {
    totalMembers: total,
    byStatus: byStatus.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {}),
  };
}

module.exports = {
  getMembers,
  getMemberById,
  createMember,
  registerMember,
  updateMember,
  deleteMember,
  createMemberLogin,
  getMemberStats,
};
