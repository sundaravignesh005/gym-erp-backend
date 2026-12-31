const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const Equipment = require('./equipment.model');

exports.getEquipment = asyncHandler(async (req, res) => {
  const equipment = await Equipment.find().sort({ createdAt: -1 }).lean();
  success(res, { data: equipment, message: 'Equipment retrieved successfully' });
});

exports.createEquipment = asyncHandler(async (req, res) => {
  const equipment = new Equipment(req.body);
  await equipment.save();
  success(res, { data: equipment, message: 'Equipment created successfully', statusCode: 201 });
});

exports.updateEquipment = asyncHandler(async (req, res) => {
  const equipment = await Equipment.findByIdAndUpdate(req.params.id, req.body, { new: true });
  success(res, { data: equipment, message: 'Equipment updated successfully' });
});
