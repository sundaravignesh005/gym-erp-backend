const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
  {
    employeeCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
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
      required: [true, 'Phone is required'],
      trim: true,
    },
    address: {
      street: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: 'India' },
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
    },
    department: {
      type: String,
      default: 'Operations',
      trim: true,
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    salaryType: {
      type: String,
      enum: ['MONTHLY', 'HOURLY', 'FIXED'],
      default: 'MONTHLY',
    },
    basicSalary: {
      type: Number,
      default: 0,
      min: 0,
    },
    allowances: {
      type: Number,
      default: 0,
      min: 0,
    },
    employmentStatus: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED'],
      default: 'ACTIVE',
    },
    leaveBalance: {
      casual: { type: Number, default: 12 },
      sick: { type: Number, default: 8 },
      annual: { type: Number, default: 15 },
    },
    branch: {
      type: String,
      default: 'Main Branch',
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

staffSchema.pre('save', async function (next) {
  if (!this.employeeCode) {
    const year = new Date().getFullYear().toString().slice(-2);
    const count = await this.constructor.countDocuments();
    const seq = String(count + 1).padStart(3, '0');
    this.employeeCode = `EMP-${year}-${seq}`;
  }
  next();
});

staffSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

staffSchema.index({ employeeCode: 1 });
staffSchema.index({ email: 1 });
staffSchema.index({ employmentStatus: 1 });
staffSchema.index({ department: 1 });

staffSchema.set('toJSON', { virtuals: true });
staffSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Staff', staffSchema);
