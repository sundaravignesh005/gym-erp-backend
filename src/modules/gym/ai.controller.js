const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const aiService = require('./ai.service');

exports.askAssistant = asyncHandler(async (req, res) => {
  const { question } = req.body;
  const result = await aiService.askBusinessAssistant(question, req.user);
  success(res, { data: result, message: 'AI business insights generated successfully' });
});

exports.getCrmInsights = asyncHandler(async (req, res) => {
  const result = await aiService.getCrmAssistantInsights();
  success(res, { data: result, message: 'AI CRM insights generated successfully' });
});

exports.getRetentionInsights = asyncHandler(async (req, res) => {
  const result = await aiService.getRetentionInsights();
  success(res, { data: result, message: 'AI retention insights generated successfully' });
});

exports.getRevenueInsights = asyncHandler(async (req, res) => {
  const result = await aiService.getRevenueInsights();
  success(res, { data: result, message: 'AI revenue insights generated successfully' });
});
