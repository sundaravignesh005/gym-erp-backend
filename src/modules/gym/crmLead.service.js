const CrmLead = require('./crmLead.model');
const ApiError = require('../../utils/ApiError');

async function listLeads(filters = {}, options = {}) {
  const { search, stage, source, assignedTo, branch } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;

  const query = {};
  if (search) {
    query.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { leadCode: { $regex: search, $options: 'i' } },
    ];
  }
  if (stage) query.stage = stage;
  if (source) query.source = source;
  if (assignedTo) query.assignedTo = assignedTo;
  if (branch) query.branch = branch;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [leads, total] = await Promise.all([
    CrmLead.find(query)
      .populate('interestedPlan', 'planCode planName price duration')
      .populate('assignedTo', 'employeeCode firstName lastName email')
      .populate('convertedMember', 'memberCode firstName lastName')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    CrmLead.countDocuments(query),
  ]);

  return {
    leads,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
}

async function getLeadById(id) {
  const lead = await CrmLead.findById(id)
    .populate('interestedPlan', 'planCode planName price duration registrationFee')
    .populate('assignedTo', 'employeeCode firstName lastName email phone')
    .populate('convertedMember', 'memberCode firstName lastName email phone')
    .lean();
  if (!lead) throw new ApiError(404, 'Lead not found');
  return lead;
}

async function createLead(data, user) {
  const leadPayload = { ...data };
  if (data.notes) {
    leadPayload.communicationHistory = [
      {
        date: new Date(),
        channel: 'NOTE',
        summary: data.notes,
        loggedBy: user?._id,
        loggedByName: user?.name || 'System',
      },
    ];
  }
  const lead = await CrmLead.create(leadPayload);
  return getLeadById(lead._id);
}

async function updateLead(id, data, user) {
  const lead = await CrmLead.findById(id);
  if (!lead) throw new ApiError(404, 'Lead not found');

  const previousStage = lead.stage;
  Object.assign(lead, data);

  if (data.stage && data.stage !== previousStage) {
    lead.communicationHistory.push({
      date: new Date(),
      channel: 'NOTE',
      summary: `Stage changed from ${previousStage} to ${data.stage}`,
      loggedBy: user?._id,
      loggedByName: user?.name || 'System',
    });
  }

  await lead.save();
  return getLeadById(lead._id);
}

async function addCommunication(id, { channel = 'CALL', summary, nextFollowUpDate }, user) {
  if (!summary || !summary.trim()) {
    throw new ApiError(400, 'Communication summary is required');
  }
  const lead = await CrmLead.findById(id);
  if (!lead) throw new ApiError(404, 'Lead not found');

  lead.communicationHistory.push({
    date: new Date(),
    channel,
    summary: summary.trim(),
    loggedBy: user?._id,
    loggedByName: user?.name || 'System',
  });

  if (nextFollowUpDate) {
    lead.followUpDate = new Date(nextFollowUpDate);
  }
  if (lead.stage === 'NEW_LEAD') {
    lead.stage = 'CONTACTED';
  }

  await lead.save();
  return getLeadById(lead._id);
}

async function deleteLead(id) {
  const lead = await CrmLead.findByIdAndDelete(id);
  if (!lead) throw new ApiError(404, 'Lead not found');
  return { deleted: true };
}

async function getLeadStats() {
  const [total, byStage, bySource, dueToday] = await Promise.all([
    CrmLead.countDocuments(),
    CrmLead.aggregate([{ $group: { _id: '$stage', count: { $sum: 1 } } }]),
    CrmLead.aggregate([{ $group: { _id: '$source', count: { $sum: 1 } } }]),
    CrmLead.countDocuments({
      stage: { $nin: ['CONVERTED', 'LOST'] },
      followUpDate: { $lte: new Date(new Date().setHours(23, 59, 59, 999)) },
    }),
  ]);

  const stageMap = byStage.reduce((acc, item) => {
    acc[item._id] = item.count;
    return acc;
  }, {});
  const converted = stageMap.CONVERTED || 0;
  const conversionRate = total > 0 ? parseFloat(((converted / total) * 100).toFixed(1)) : 0;

  return {
    totalLeads: total,
    convertedLeads: converted,
    conversionRate,
    dueFollowUps: dueToday,
    byStage: stageMap,
    bySource: bySource.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {}),
  };
}

module.exports = {
  listLeads,
  getLeadById,
  createLead,
  updateLead,
  addCommunication,
  deleteLead,
  getLeadStats,
};
