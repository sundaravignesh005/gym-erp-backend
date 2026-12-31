const Member = require('./member.model');
const Membership = require('./membership.model');
const MembershipPlan = require('./membershipPlan.model');
const GymPayment = require('./payment.model');
const Invoice = require('./invoice.model');
const Attendance = require('./attendance.model');
const CrmLead = require('./crmLead.model');
const Trainer = require('./trainer.model');
const Staff = require('./staff.model');
const SalaryRecord = require('./salary.model');
const AiInsight = require('./aiInsight.model');

function formatINR(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`;
}

/**
 * AI Business Assistant: Answers admin natural-language questions strictly from live MongoDB data.
 * Never modifies records or exposes credentials/secrets.
 */
async function askBusinessAssistant(question, actorUser) {
  const q = (question || '').toLowerCase().trim();
  if (!q) {
    return {
      answer: 'Please enter a business question (e.g., "What is this month\'s total revenue?" or "How many active members do we have?").',
      metrics: [],
      category: 'HELP',
    };
  }

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  let answer = '';
  let metrics = [];
  let table = null;

  if (q.includes('revenue') || q.includes('income') || q.includes('collection') || q.includes('earned')) {
    const [monthAgg, totalAgg, pendingAgg] = await Promise.all([
      GymPayment.aggregate([
        { $match: { status: 'SUCCESS', paymentType: { $ne: 'REFUND' }, paymentDate: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      GymPayment.aggregate([
        { $match: { status: 'SUCCESS', paymentType: { $ne: 'REFUND' } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Invoice.aggregate([
        { $match: { status: { $in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] }, pendingAmount: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$pendingAmount' }, count: { $sum: 1 } } },
      ]),
    ]);
    const monthRev = monthAgg[0]?.total || 0;
    const monthCount = monthAgg[0]?.count || 0;
    const allTimeRev = totalAgg[0]?.total || 0;
    const pendingTotal = pendingAgg[0]?.total || 0;

    answer = `This month's collected revenue is ${formatINR(monthRev)} across ${monthCount} successful payment(s). All-time collected revenue is ${formatINR(allTimeRev)}, with ${formatINR(pendingTotal)} currently pending across ${pendingAgg[0]?.count || 0} open invoice(s).`;
    metrics = [
      { label: 'This Month Revenue', value: formatINR(monthRev) },
      { label: 'Payments This Month', value: monthCount },
      { label: 'All-Time Revenue', value: formatINR(allTimeRev) },
      { label: 'Pending Collections', value: formatINR(pendingTotal) },
    ];
  } else if (q.includes('expire') || q.includes('expiring') || q.includes('renewal')) {
    const expiring = await Membership.find({
      status: 'ACTIVE',
      endDate: { $gte: now, $lte: weekAhead },
    })
      .populate('member', 'memberCode firstName lastName phone')
      .populate('plan', 'planName')
      .sort({ endDate: 1 })
      .lean();

    const expiredCount = await Membership.countDocuments({ status: 'EXPIRED' });

    answer = `There are ${expiring.length} active membership(s) expiring within the next 7 days, and ${expiredCount} already expired membership(s) awaiting renewal.`;
    metrics = [
      { label: 'Expiring This Week', value: expiring.length },
      { label: 'Already Expired', value: expiredCount },
    ];
    table = expiring.slice(0, 10).map((m) => ({
      memberCode: m.member?.memberCode,
      memberName: `${m.member?.firstName || ''} ${m.member?.lastName || ''}`.trim(),
      plan: m.plan?.planName || 'N/A',
      expiryDate: new Date(m.endDate).toLocaleDateString('en-IN'),
      phone: m.member?.phone || 'N/A',
    }));
  } else if (q.includes('pending') || q.includes('due') || q.includes('unpaid') || q.includes('outstanding')) {
    const pendingInvoices = await Invoice.find({
      status: { $in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] },
      pendingAmount: { $gt: 0 },
    })
      .populate('member', 'memberCode firstName lastName phone')
      .sort({ pendingAmount: -1 })
      .lean();

    const totalPending = pendingInvoices.reduce((s, inv) => s + (inv.pendingAmount || 0), 0);
    answer = `There are ${pendingInvoices.length} invoice(s) with pending balances totaling ${formatINR(totalPending)}.`;
    metrics = [
      { label: 'Pending Invoices', value: pendingInvoices.length },
      { label: 'Total Outstanding', value: formatINR(totalPending) },
    ];
    table = pendingInvoices.slice(0, 10).map((inv) => ({
      invoiceNumber: inv.invoiceNumber,
      member: `${inv.member?.firstName || ''} ${inv.member?.lastName || ''}`.trim(),
      totalAmount: formatINR(inv.totalAmount),
      paidAmount: formatINR(inv.paidAmount),
      pendingAmount: formatINR(inv.pendingAmount),
      status: inv.status,
    }));
  } else if (q.includes('plan') && (q.includes('highest') || q.includes('top') || q.includes('best') || q.includes('popular') || q.includes('sales'))) {
    const planStats = await Membership.aggregate([
      {
        $group: {
          _id: '$plan',
          salesCount: { $sum: 1 },
          totalRevenue: { $sum: '$totalAmount' },
        },
      },
      {
        $lookup: {
          from: 'membershipplans',
          localField: '_id',
          foreignField: '_id',
          as: 'plan',
        },
      },
      { $unwind: { path: '$plan', preserveNullAndEmptyArrays: true } },
      { $sort: { salesCount: -1, totalRevenue: -1 } },
    ]);

    const top = planStats[0];
    if (top) {
      answer = `The highest-selling membership plan is "${top.plan?.planName || 'Unknown'}" with ${top.salesCount} membership(s) and ${formatINR(top.totalRevenue)} in total billed value.`;
    } else {
      answer = 'No membership plan sales have been recorded yet.';
    }
    metrics = planStats.slice(0, 4).map((p) => ({
      label: p.plan?.planName || 'Plan',
      value: `${p.salesCount} sold (${formatINR(p.totalRevenue)})`,
    }));
  } else if (q.includes('new member') || q.includes('joined') || q.includes('registration')) {
    const [joinedThisMonth, totalMembers] = await Promise.all([
      Member.countDocuments({ joiningDate: { $gte: monthStart, $lte: monthEnd } }),
      Member.countDocuments(),
    ]);
    answer = `${joinedThisMonth} new member(s) joined this month out of ${totalMembers} total registered members.`;
    metrics = [
      { label: 'Joined This Month', value: joinedThisMonth },
      { label: 'Total Members', value: totalMembers },
    ];
  } else if (q.includes('active member') || q.includes('how many member') || q.includes('members')) {
    const [activeMembers, inactiveMembers, activeMemberships] = await Promise.all([
      Member.countDocuments({ status: 'ACTIVE' }),
      Member.countDocuments({ status: { $ne: 'ACTIVE' } }),
      Membership.countDocuments({ status: 'ACTIVE' }),
    ]);
    answer = `We currently have ${activeMembers} active member profile(s) (${inactiveMembers} inactive/suspended) and ${activeMemberships} active membership subscription(s).`;
    metrics = [
      { label: 'Active Members', value: activeMembers },
      { label: 'Active Memberships', value: activeMemberships },
      { label: 'Inactive/Suspended', value: inactiveMembers },
    ];
  } else if (q.includes('lead') || q.includes('crm') || q.includes('conversion')) {
    const [totalLeads, converted, hot] = await Promise.all([
      CrmLead.countDocuments(),
      CrmLead.countDocuments({ stage: 'CONVERTED' }),
      CrmLead.countDocuments({ stage: { $in: ['INTERESTED', 'TRIAL_SCHEDULED', 'FOLLOW_UP'] } }),
    ]);
    const rate = totalLeads > 0 ? ((converted / totalLeads) * 100).toFixed(1) : '0';
    answer = `CRM tracks ${totalLeads} total lead(s): ${converted} converted (${rate}% conversion rate) and ${hot} warm/follow-up leads actively in pipeline.`;
    metrics = [
      { label: 'Total Leads', value: totalLeads },
      { label: 'Converted', value: converted },
      { label: 'Conversion Rate', value: `${rate}%` },
      { label: 'Active Pipeline', value: hot },
    ];
  } else if (q.includes('salary') || q.includes('payroll') || q.includes('staff') || q.includes('trainer')) {
    const [trainersCount, staffCount, monthPayroll] = await Promise.all([
      Trainer.countDocuments({ status: 'ACTIVE' }),
      Staff.countDocuments({ employmentStatus: 'ACTIVE' }),
      SalaryRecord.aggregate([
        { $match: { month: now.getMonth() + 1, year: now.getFullYear() } },
        { $group: { _id: null, total: { $sum: '$netSalary' }, count: { $sum: 1 } } },
      ]),
    ]);
    answer = `You have ${trainersCount} active trainer(s) and ${staffCount} active staff member(s). This month's processed payroll totals ${formatINR(monthPayroll[0]?.total || 0)} across ${monthPayroll[0]?.count || 0} salary record(s).`;
    metrics = [
      { label: 'Active Trainers', value: trainersCount },
      { label: 'Active Staff', value: staffCount },
      { label: 'Month Payroll', value: formatINR(monthPayroll[0]?.total || 0) },
    ];
  } else {
    // General executive snapshot
    const [activeMembers, monthRev, pendingInv, expiringWeek, activeLeads] = await Promise.all([
      Member.countDocuments({ status: 'ACTIVE' }),
      GymPayment.aggregate([
        { $match: { status: 'SUCCESS', paymentDate: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Invoice.aggregate([
        { $match: { status: { $in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] }, pendingAmount: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$pendingAmount' } } },
      ]),
      Membership.countDocuments({ status: 'ACTIVE', endDate: { $gte: now, $lte: weekAhead } }),
      CrmLead.countDocuments({ stage: { $nin: ['CONVERTED', 'LOST'] } }),
    ]);

    answer = `Here is your live ERP snapshot: ${activeMembers} active members, ${formatINR(monthRev[0]?.total || 0)} revenue collected this month, ${formatINR(pendingInv[0]?.total || 0)} in pending invoices, ${expiringWeek} memberships expiring in 7 days, and ${activeLeads} active CRM leads.`;
    metrics = [
      { label: 'Active Members', value: activeMembers },
      { label: 'Month Revenue', value: formatINR(monthRev[0]?.total || 0) },
      { label: 'Pending Payments', value: formatINR(pendingInv[0]?.total || 0) },
      { label: 'Expiring (7d)', value: expiringWeek },
      { label: 'Open CRM Leads', value: activeLeads },
    ];
  }

  await AiInsight.create({
    category: 'BUSINESS_QUERY',
    prompt: question,
    title: 'AI Business Assistant Query',
    summary: answer,
    data: { metrics },
    generatedBy: actorUser?._id,
  });

  return { answer, metrics, table };
}

/**
 * AI CRM Assistant: Identifies leads needing attention, suggests follow-up actions,
 * generates customer follow-up messages, and summarizes lead history.
 */
async function getCrmAssistantInsights() {
  const now = new Date();
  const leads = await CrmLead.find({ stage: { $nin: ['CONVERTED', 'LOST'] } })
    .populate('interestedPlan', 'planName price duration')
    .populate('assignedTo', 'firstName lastName')
    .sort({ followUpDate: 1, updatedAt: 1 })
    .lean();

  const recommendations = leads.map((lead) => {
    const daysSinceUpdate = Math.floor((now - new Date(lead.updatedAt)) / (1000 * 60 * 60 * 24));
    const isOverdue = lead.followUpDate && new Date(lead.followUpDate) <= now;
    const planName = lead.interestedPlan?.planName || 'our gym membership plans';
    const planPrice = lead.interestedPlan?.price ? ` (${formatINR(lead.interestedPlan.price)})` : '';

    let urgency = 'NORMAL';
    let suggestedAction = 'Send regular check-in message';
    if (isOverdue) {
      urgency = 'HIGH';
      suggestedAction = 'Follow-up date is due/overdue — call today and confirm next step';
    } else if (lead.stage === 'TRIAL_SCHEDULED') {
      urgency = 'HIGH';
      suggestedAction = 'Confirm trial session timing and prepare onboarding offer';
    } else if (lead.stage === 'INTERESTED') {
      urgency = 'HIGH';
      suggestedAction = 'High conversion potential — offer registration discount or trial pass';
    } else if (daysSinceUpdate >= 5) {
      urgency = 'MEDIUM';
      suggestedAction = `No activity for ${daysSinceUpdate} days — re-engage with value message`;
    }

    const lastComm = lead.communicationHistory?.[lead.communicationHistory.length - 1];
    const historySummary = lead.communicationHistory?.length
      ? `${lead.communicationHistory.length} touchpoint(s). Latest (${lastComm.channel}): "${lastComm.summary}"`
      : 'No communication logged yet.';

    const firstName = lead.fullName.split(' ')[0];
    const generatedMessage =
      lead.stage === 'TRIAL_SCHEDULED'
        ? `Hi ${firstName}, looking forward to welcoming you at SmartERP Gym for your trial session! We've reserved your slot and will walk you through ${planName}${planPrice}. Reply if you'd like any timing adjustment.`
        : `Hi ${firstName}, thanks for connecting with SmartERP Gym! Checking in regarding ${planName}${planPrice}. Would you like to book a free guided gym tour this week or proceed with registration?`;

    return {
      leadId: lead._id,
      leadCode: lead.leadCode,
      fullName: lead.fullName,
      phone: lead.phone,
      stage: lead.stage,
      urgency,
      daysSinceUpdate,
      followUpDate: lead.followUpDate,
      suggestedAction,
      historySummary,
      generatedMessage,
    };
  });

  return {
    totalOpenLeads: leads.length,
    highAttentionCount: recommendations.filter((r) => r.urgency === 'HIGH').length,
    recommendations,
  };
}

/**
 * AI Member Retention Insights: Detects declining attendance, upcoming expiries,
 * and unpaid dues with transparent factual factors behind every prediction.
 */
async function getRetentionInsights() {
  const now = new Date();
  const days14Ago = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const days28Ago = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000);

  const activeMembers = await Member.find({ status: 'ACTIVE' })
    .select('memberCode firstName lastName phone email joiningDate')
    .lean();

  const insights = [];

  for (const m of activeMembers) {
    const [recent14Count, prev14Count, lastAttendance, latestMembership, pendingInvoices] = await Promise.all([
      Attendance.countDocuments({ member: m._id, date: { $gte: days14Ago } }),
      Attendance.countDocuments({ member: m._id, date: { $gte: days28Ago, $lt: days14Ago } }),
      Attendance.findOne({ member: m._id }).sort({ date: -1 }).select('date').lean(),
      Membership.findOne({ member: m._id }).sort({ endDate: -1 }).populate('plan', 'planName').lean(),
      Invoice.find({ member: m._id, status: { $in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] }, pendingAmount: { $gt: 0 } }).lean(),
    ]);

    let riskScore = 0;
    const factors = [];
    const suggestions = [];

    const daysSinceLastVisit = lastAttendance
      ? Math.floor((now - new Date(lastAttendance.date)) / (1000 * 60 * 60 * 24))
      : null;

    if (daysSinceLastVisit === null) {
      riskScore += 35;
      factors.push('No gym check-ins recorded since joining');
      suggestions.push('Schedule an onboarding call and complimentary trainer orientation');
    } else if (daysSinceLastVisit >= 14) {
      riskScore += 45;
      factors.push(`Inactive for ${daysSinceLastVisit} days (last visit: ${new Date(lastAttendance.date).toLocaleDateString('en-IN')})`);
      suggestions.push('Send personal check-in message and offer a 1-on-1 re-activation session');
    } else if (prev14Count > 0 && recent14Count < prev14Count) {
      const dropPct = Math.round(((prev14Count - recent14Count) / prev14Count) * 100);
      if (dropPct >= 40) {
        riskScore += 30;
        factors.push(`Attendance dropped ${dropPct}% (${prev14Count} visits in prior 14d -> ${recent14Count} visits in last 14d)`);
        suggestions.push('Assign trainer check-in to refresh workout routine');
      }
    }

    if (latestMembership) {
      const daysLeft = Math.ceil((new Date(latestMembership.endDate) - now) / (1000 * 60 * 60 * 24));
      if (latestMembership.status === 'EXPIRED' || daysLeft <= 0) {
        riskScore += 35;
        factors.push(`Membership (${latestMembership.plan?.planName || 'Plan'}) expired`);
        suggestions.push('Offer renewal incentive within 48 hours');
      } else if (daysLeft <= 10) {
        riskScore += 25;
        factors.push(`Membership expires in ${daysLeft} day(s) on ${new Date(latestMembership.endDate).toLocaleDateString('en-IN')}`);
        suggestions.push('Send early renewal reminder with loyalty discount');
      }
    } else {
      riskScore += 20;
      factors.push('No active membership plan attached');
      suggestions.push('Reach out to enroll in an active membership plan');
    }

    const pendingTotal = pendingInvoices.reduce((s, inv) => s + (inv.pendingAmount || 0), 0);
    if (pendingTotal > 0) {
      riskScore += 15;
      factors.push(`Outstanding invoice balance of ${formatINR(pendingTotal)}`);
      suggestions.push('Share payment link or flexible installment reminder');
    }

    if (factors.length === 0) {
      factors.push(`Consistent attendance (${recent14Count} visits in last 14 days)`);
      suggestions.push('Maintain engagement with monthly fitness check-in');
    }

    const riskLevel = riskScore >= 60 ? 'HIGH' : riskScore >= 30 ? 'MEDIUM' : 'LOW';
    insights.push({
      memberId: m._id,
      memberCode: m.memberCode,
      fullName: `${m.firstName} ${m.lastName}`,
      phone: m.phone,
      email: m.email,
      riskScore: Math.min(100, riskScore),
      riskLevel,
      recent14Visits: recent14Count,
      prev14Visits: prev14Count,
      daysSinceLastVisit,
      factors,
      suggestions,
    });
  }

  insights.sort((a, b) => b.riskScore - a.riskScore);

  return {
    analyzedMembers: activeMembers.length,
    highRiskCount: insights.filter((i) => i.riskLevel === 'HIGH').length,
    mediumRiskCount: insights.filter((i) => i.riskLevel === 'MEDIUM').length,
    members: insights,
  };
}

/**
 * AI Revenue Insights: Compares monthly collections, identifies outstanding payments,
 * and summarizes revenue trends across plans and payment modes.
 */
async function getRevenueInsights() {
  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  const [thisMonthAgg, lastMonthAgg, outstandingInvoices, planBreakdown, modeBreakdown] = await Promise.all([
    GymPayment.aggregate([
      { $match: { status: 'SUCCESS', paymentType: { $ne: 'REFUND' }, paymentDate: { $gte: thisMonthStart } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    GymPayment.aggregate([
      { $match: { status: 'SUCCESS', paymentType: { $ne: 'REFUND' }, paymentDate: { $gte: lastMonthStart, $lte: lastMonthEnd } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Invoice.find({ status: { $in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] }, pendingAmount: { $gt: 0 } })
      .populate('member', 'memberCode firstName lastName phone')
      .sort({ pendingAmount: -1 })
      .limit(15)
      .lean(),
    Membership.aggregate([
      { $group: { _id: '$plan', count: { $sum: 1 }, billed: { $sum: '$totalAmount' }, collected: { $sum: '$paidAmount' } } },
      { $lookup: { from: 'membershipplans', localField: '_id', foreignField: '_id', as: 'plan' } },
      { $unwind: { path: '$plan', preserveNullAndEmptyArrays: true } },
      { $project: { planName: { $ifNull: ['$plan.planName', 'Unknown'] }, count: 1, billed: 1, collected: 1 } },
      { $sort: { collected: -1 } },
    ]),
    GymPayment.aggregate([
      { $match: { status: 'SUCCESS', paymentType: { $ne: 'REFUND' } } },
      { $group: { _id: '$paymentMode', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]),
  ]);

  const thisMonthRev = thisMonthAgg[0]?.total || 0;
  const lastMonthRev = lastMonthAgg[0]?.total || 0;
  const momDelta = thisMonthRev - lastMonthRev;
  const momPct = lastMonthRev > 0 ? parseFloat(((momDelta / lastMonthRev) * 100).toFixed(1)) : null;
  const totalOutstanding = outstandingInvoices.reduce((s, inv) => s + (inv.pendingAmount || 0), 0);

  const summary = `Current month collections stand at ${formatINR(thisMonthRev)} (${thisMonthAgg[0]?.count || 0} transactions) compared to ${formatINR(lastMonthRev)} last month${
    momPct !== null ? ` (${momPct >= 0 ? '+' : ''}${momPct}% MoM)` : ''
  }. Outstanding receivables total ${formatINR(totalOutstanding)} across ${outstandingInvoices.length} invoice(s).`;

  return {
    summary,
    thisMonthRevenue: thisMonthRev,
    lastMonthRevenue: lastMonthRev,
    monthOverMonthPct: momPct,
    totalOutstanding,
    outstandingInvoices: outstandingInvoices.map((inv) => ({
      _id: inv._id,
      invoiceNumber: inv.invoiceNumber,
      memberName: `${inv.member?.firstName || ''} ${inv.member?.lastName || ''}`.trim(),
      memberCode: inv.member?.memberCode,
      phone: inv.member?.phone,
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      pendingAmount: inv.pendingAmount,
      status: inv.status,
      dueDate: inv.dueDate,
    })),
    planBreakdown,
    modeBreakdown,
  };
}

module.exports = {
  askBusinessAssistant,
  getCrmAssistantInsights,
  getRetentionInsights,
  getRevenueInsights,
};
