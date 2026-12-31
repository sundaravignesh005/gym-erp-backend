const router = require('express').Router();
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const GymSettings = require('./gymSettings.model');
const { authenticate, authorize, recordAudit } = require('../../middleware/auth.middleware');

router.use(authenticate);

router.get(
  '/',
  authorize('ADMIN', 'STAFF', 'TRAINER', 'MEMBER'),
  asyncHandler(async (req, res) => {
    let settings = await GymSettings.findOne({ key: 'DEFAULT' }).lean();
    if (!settings) {
      settings = await GymSettings.create({
        key: 'DEFAULT',
        branches: [{ name: 'Main Branch', code: 'BR-001', city: 'Bengaluru', isActive: true }],
      });
    }
    success(res, { data: settings, message: 'Gym settings retrieved successfully' });
  })
);

router.put(
  '/',
  authorize('ADMIN'),
  asyncHandler(async (req, res) => {
    const settings = await GymSettings.findOneAndUpdate(
      { key: 'DEFAULT' },
      { $set: req.body },
      { new: true, upsert: true, runValidators: true }
    ).lean();
    await recordAudit(req, {
      action: 'UPDATE_GYM_SETTINGS',
      resourceType: 'GymSettings',
      resourceId: settings._id,
    });
    success(res, { data: settings, message: 'Gym settings updated successfully' });
  })
);

module.exports = router;
