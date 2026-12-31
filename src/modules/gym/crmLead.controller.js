const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const crmService = require('./crmLead.service');
const { recordAudit } = require('../../middleware/auth.middleware');

exports.listLeads = asyncHandler(async (req, res) => {
  const { search, stage, source, assignedTo, branch, page, limit, sortBy, sortOrder } = req.query;
  const filters = { search, stage, source, assignedTo, branch };
  if (req.user.role === 'STAFF' && req.query.mine === 'true' && req.user.linkedStaff) {
    filters.assignedTo = req.user.linkedStaff;
  }
  const result = await crmService.listLeads(filters, { page, limit, sortBy, sortOrder });
  success(res, { data: result.leads, meta: result.pagination, message: 'CRM leads retrieved successfully' });
});

exports.getLeadStats = asyncHandler(async (req, res) => {
  const stats = await crmService.getLeadStats();
  success(res, { data: stats, message: 'CRM statistics retrieved successfully' });
});

exports.getLeadById = asyncHandler(async (req, res) => {
  const lead = await crmService.getLeadById(req.params.id);
  success(res, { data: lead, message: 'CRM lead retrieved successfully' });
});

exports.createLead = asyncHandler(async (req, res) => {
  const lead = await crmService.createLead(req.body, req.user);
  await recordAudit(req, {
    action: 'CREATE_CRM_LEAD',
    resourceType: 'CrmLead',
    resourceId: lead._id,
    details: { leadCode: lead.leadCode, fullName: lead.fullName },
  });
  success(res, { data: lead, message: 'Lead created successfully', statusCode: 201 });
});

exports.updateLead = asyncHandler(async (req, res) => {
  const lead = await crmService.updateLead(req.params.id, req.body, req.user);
  await recordAudit(req, {
    action: 'UPDATE_CRM_LEAD',
    resourceType: 'CrmLead',
    resourceId: lead._id,
    details: { stage: lead.stage },
  });
  success(res, { data: lead, message: 'Lead updated successfully' });
});

exports.addCommunication = asyncHandler(async (req, res) => {
  const lead = await crmService.addCommunication(req.params.id, req.body, req.user);
  success(res, { data: lead, message: 'Communication logged successfully' });
});

exports.deleteLead = asyncHandler(async (req, res) => {
  const result = await crmService.deleteLead(req.params.id);
  await recordAudit(req, {
    action: 'DELETE_CRM_LEAD',
    resourceType: 'CrmLead',
    resourceId: req.params.id,
  });
  success(res, { data: result, message: 'Lead deleted successfully' });
});
