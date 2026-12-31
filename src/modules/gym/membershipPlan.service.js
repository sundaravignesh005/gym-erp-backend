const MembershipPlan = require('./membershipPlan.model');
const ApiError = require('../../utils/ApiError');

async function getPlans(filters = {}, options = {}) {
  const { search, isActive } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;

  const query = {};
  if (search) {
    query.$or = [
      { planCode: { $regex: search, $options: 'i' } },
      { planName: { $regex: search, $options: 'i' } },
    ];
  }
  if (isActive !== undefined) query.isActive = isActive === 'true';

  const skip = (page - 1) * limit;
  const sort = {};
  sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

  const [plans, total] = await Promise.all([
    MembershipPlan.find(query).sort(sort).skip(skip).limit(limit).lean(),
    MembershipPlan.countDocuments(query),
  ]);

  return {
    plans,
    pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
  };
}

async function getPlanById(id) {
  const plan = await MembershipPlan.findById(id).lean();
  if (!plan) throw new ApiError(404, 'Plan not found');
  return plan;
}

async function createPlan(data) {
  const plan = new MembershipPlan(data);
  await plan.save();
  return plan.toObject();
}

async function updatePlan(id, data) {
  const plan = await MembershipPlan.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!plan) throw new ApiError(404, 'Plan not found');
  return plan.toObject();
}

async function deletePlan(id) {
  const plan = await MembershipPlan.findById(id);
  if (!plan) throw new ApiError(404, 'Plan not found');
  
  plan.isActive = false;
  await plan.save();
  return { deleted: true };
}

module.exports = {
  getPlans,
  getPlanById,
  createPlan,
  updatePlan,
  deletePlan,
};
