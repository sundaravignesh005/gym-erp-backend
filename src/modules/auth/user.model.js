const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    userCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    role: {
      type: String,
      enum: ['ADMIN', 'TRAINER', 'STAFF', 'MEMBER'],
      required: [true, 'Role is required'],
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
    },
    linkedMember: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
    },
    linkedTrainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
    linkedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
    },
    branch: {
      type: String,
      default: 'Main Branch',
      trim: true,
    },
    lastLoginAt: Date,
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', async function (next) {
  if (!this.userCode) {
    const prefixMap = {
      ADMIN: 'ADM',
      TRAINER: 'UTRN',
      STAFF: 'USTF',
      MEMBER: 'UMEM',
    };
    const prefix = prefixMap[this.role] || 'USR';
    const count = await this.constructor.countDocuments();
    const suffix = Math.floor(100 + Math.random() * 900);
    this.userCode = `${prefix}-${String(count + 1).padStart(4, '0')}-${suffix}`;
  }
  next();
});

userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function (plainPassword) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
};

userSchema.index({ email: 1 });
userSchema.index({ role: 1, status: 1 });
userSchema.index({ linkedMember: 1 });
userSchema.index({ linkedTrainer: 1 });
userSchema.index({ linkedStaff: 1 });

module.exports = mongoose.model('User', userSchema);
