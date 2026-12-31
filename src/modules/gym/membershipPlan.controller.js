const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const planService = require('./membershipPlan.service');

exports.getPlans = asyncHandler(async (req, res) => {
  const { search, isActive, page, limit, sortBy, sortOrder } = req.query;
  const result = await planService.getPlans(
    { search, isActive },
    { page, limit, sortBy, sortOrder }
  );
  success(res, { data: result.plans, meta: result.pagination, message: 'Plans retrieved successfully' });
});

exports.getPlanById = asyncHandler(async (req, res) => {
  const plan = await planService.getPlanById(req.params.id);
  success(res, { data: plan, message: 'Plan retrieved successfully' });
});

exports.createPlan = asyncHandler(async (req, res) => {
  console.log('Received plan data:', JSON.stringify(req.body, null, 2));
  const plan = await planService.createPlan(req.body);
  success(res, { data: plan, message: 'Plan created successfully', statusCode: 201 });
});

exports.updatePlan = asyncHandler(async (req, res) => {
  const plan = await planService.updatePlan(req.params.id, req.body);
  success(res, { data: plan, message: 'Plan updated successfully' });
});

exports.deletePlan = asyncHandler(async (req, res) => {
  const result = await planService.deletePlan(req.params.id);
  success(res, { data: result, message: 'Plan deactivated successfully' });
});
