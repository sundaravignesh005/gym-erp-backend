const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const healthService = require('./health.service');

exports.getHealth = asyncHandler(async (req, res) => {
  success(res, { data: healthService.getHealth(), message: 'API is healthy' });
});
