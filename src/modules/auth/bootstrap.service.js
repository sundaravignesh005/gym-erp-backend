const User = require('./user.model');
const Member = require('../gym/member.model');
const Trainer = require('../gym/trainer.model');
const Staff = require('../gym/staff.model');
const MembershipPlan = require('../gym/membershipPlan.model');
const GymSettings = require('../gym/gymSettings.model');

/**
 * Non-destructive bootstrap:
 * - Never deletes or overwrites existing records.
 * - Ensures GymSettings, default MembershipPlans (3M/6M/1Y if missing),
 *   and baseline role accounts exist so all 4 portals can log in immediately.
 */
async function runBootstrap() {
  try {
    // 1. Ensure GymSettings
    const settingsCount = await GymSettings.countDocuments();
    if (settingsCount === 0) {
      await GymSettings.create({
        key: 'DEFAULT',
        branches: [
          { name: 'Main Branch', code: 'BR-001', city: 'Bengaluru', phone: '+91 98765 43210', isActive: true },
        ],
      });
    }

    // 2. Ensure default 3M / 6M / 1Y plans if missing (preserve existing plans)
    const defaultPlans = [
      {
        planName: 'Quarterly Transformation (3 Months)',
        duration: { value: 3, unit: 'MONTHS' },
        price: 4500,
        registrationFee: 500,
        discountEligible: true,
        description: '3-month full gym access with fitness assessment and locker access.',
        benefits: ['Full Gym Access', 'Initial Fitness Assessment', 'Locker Facility'],
        includes: { gymAccess: true, lockerFacility: true },
        isActive: true,
      },
      {
        planName: 'Half-Yearly Pro (6 Months)',
        duration: { value: 6, unit: 'MONTHS' },
        price: 8000,
        registrationFee: 500,
        discountEligible: true,
        description: '6-month all-access membership including group classes and diet guidance.',
        benefits: ['Full Gym Access', 'Group Classes', 'Diet Plan', 'Locker Facility'],
        includes: { gymAccess: true, groupClasses: true, dietPlan: true, lockerFacility: true },
        isActive: true,
      },
      {
        planName: 'Annual Elite (1 Year)',
        duration: { value: 1, unit: 'YEARS' },
        price: 14500,
        registrationFee: 0,
        discountEligible: true,
        description: '12-month VIP membership with steam bath, group classes, and trainer onboarding.',
        benefits: ['Full Gym Access', 'Personal Trainer Onboarding', 'Group Classes', 'Steam Bath', 'Diet Plan'],
        includes: { gymAccess: true, personalTrainer: true, groupClasses: true, lockerFacility: true, dietPlan: true, steamBath: true },
        isActive: true,
      },
    ];

    for (const p of defaultPlans) {
      const exists = await MembershipPlan.findOne({
        'duration.value': p.duration.value,
        'duration.unit': p.duration.unit,
      });
      if (!exists) {
        await MembershipPlan.create(p);
      }
    }

    // 3. Ensure ADMIN account
    const adminExists = await User.findOne({ role: 'ADMIN' });
    if (!adminExists) {
      const passwordHash = await User.hashPassword('Admin@123');
      await User.create({
        name: 'Gym Administrator',
        email: 'admin@smarterp.com',
        phone: '+91 98765 00001',
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
      });
      console.log('[bootstrap] Created default ADMIN account: admin@smarterp.com');
    }

    // 4. Ensure STAFF profile + account
    let staffRecord = await Staff.findOne();
    if (!staffRecord) {
      staffRecord = await Staff.create({
        firstName: 'Ananya',
        lastName: 'Sharma',
        email: 'staff@smarterp.com',
        phone: '+91 98765 00002',
        designation: 'Front Desk & Operations Manager',
        department: 'Operations',
        salaryType: 'MONTHLY',
        basicSalary: 28000,
        allowances: 4000,
        employmentStatus: 'ACTIVE',
      });
    }
    const staffUserExists = await User.findOne({ role: 'STAFF' });
    if (!staffUserExists) {
      const passwordHash = await User.hashPassword('Staff@123');
      const staffEmail = await User.findOne({ email: 'staff@smarterp.com' })
        ? staffRecord.email
        : 'staff@smarterp.com';
      const user = await User.create({
        name: `${staffRecord.firstName} ${staffRecord.lastName}`,
        email: staffEmail,
        phone: staffRecord.phone,
        passwordHash,
        role: 'STAFF',
        linkedStaff: staffRecord._id,
        status: 'ACTIVE',
      });
      staffRecord.user = user._id;
      await staffRecord.save();
      console.log(`[bootstrap] Created default STAFF account: ${staffEmail}`);
    }

    // 5. Ensure TRAINER account linked to first trainer (or create one if none)
    let trainerRecord = await Trainer.findOne();
    if (!trainerRecord) {
      trainerRecord = await Trainer.create({
        firstName: 'Vikram',
        lastName: 'Rao',
        email: 'trainer@smarterp.com',
        phone: '+91 98765 00003',
        specialization: ['Strength & Conditioning', 'Weight Loss'],
        qualification: 'ACE Certified Personal Trainer',
        experience: 6,
        salary: 45000,
        basicSalary: 40000,
        allowances: 5000,
        status: 'ACTIVE',
      });
    }
    const trainerUserExists = await User.findOne({ role: 'TRAINER' });
    if (!trainerUserExists) {
      const passwordHash = await User.hashPassword('Trainer@123');
      const demoTrainerEmail = await User.findOne({ email: 'trainer@smarterp.com' })
        ? trainerRecord.email
        : 'trainer@smarterp.com';
      const user = await User.create({
        name: `${trainerRecord.firstName} ${trainerRecord.lastName}`,
        email: demoTrainerEmail,
        phone: trainerRecord.phone,
        passwordHash,
        role: 'TRAINER',
        linkedTrainer: trainerRecord._id,
        status: 'ACTIVE',
      });
      trainerRecord.user = user._id;
      await trainerRecord.save();
      console.log(`[bootstrap] Created default TRAINER account: ${demoTrainerEmail}`);
    }

    // 6. Ensure MEMBER account linked to first member (or create one if none)
    let memberRecord = await Member.findOne({ status: 'ACTIVE' }) || (await Member.findOne());
    if (!memberRecord) {
      memberRecord = await Member.create({
        firstName: 'Rahul',
        lastName: 'Verma',
        email: 'member@smarterp.com',
        phone: '+91 98765 00004',
        gender: 'MALE',
        status: 'ACTIVE',
      });
    }
    const memberUserExists = await User.findOne({ role: 'MEMBER' });
    if (!memberUserExists) {
      const passwordHash = await User.hashPassword('Member@123');
      const demoMemberEmail = await User.findOne({ email: 'member@smarterp.com' })
        ? memberRecord.email
        : 'member@smarterp.com';
      const user = await User.create({
        name: `${memberRecord.firstName} ${memberRecord.lastName}`,
        email: demoMemberEmail,
        phone: memberRecord.phone,
        passwordHash,
        role: 'MEMBER',
        linkedMember: memberRecord._id,
        status: 'ACTIVE',
      });
      memberRecord.user = user._id;
      await memberRecord.save();
      console.log(`[bootstrap] Created default MEMBER account: ${demoMemberEmail}`);
    }
  } catch (err) {
    console.error('[bootstrap] Error during bootstrap:', err.message);
  }
}

module.exports = { runBootstrap };
