const mongoose = require('mongoose');

const salaryRecordSchema = new mongoose.Schema(
  {
    payslipNumber: {
      type: String,
      unique: true,
      uppercase: true,
    },
    employeeType: {
      type: String,
      enum: ['TRAINER', 'STAFF'],
      required: true,
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
    },
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
    },
    employeeCode: String,
    employeeName: {
      type: String,
      required: true,
    },
    designation: {
      type: String,
      default: 'Employee',
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
    },
    basicSalary: {
      type: Number,
      required: true,
      min: 0,
    },
    allowances: {
      type: Number,
      default: 0,
      min: 0,
    },
    bonus: {
      type: Number,
      default: 0,
      min: 0,
    },
    deductions: {
      type: Number,
      default: 0,
      min: 0,
    },
    attendanceAdjustments: {
      type: Number,
      default: 0,
    },
    workingDays: {
      type: Number,
      default: 26,
    },
    presentDays: {
      type: Number,
      default: 26,
    },
    leaveDays: {
      type: Number,
      default: 0,
    },
    netSalary: {
      type: Number,
      default: 0,
    },
    paymentDate: Date,
    paymentMethod: {
      type: String,
      enum: ['BANK_TRANSFER', 'CASH', 'UPI', 'CHEQUE', 'OTHER'],
      default: 'BANK_TRANSFER',
    },
    transactionRef: String,
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSED', 'PAID'],
      default: 'PENDING',
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

salaryRecordSchema.pre('save', async function (next) {
  if (!this.payslipNumber) {
    const count = await this.constructor.countDocuments();
    const mm = String(this.month).padStart(2, '0');
    const yy = String(this.year).slice(-2);
    this.payslipNumber = `PAYSLIP-${yy}${mm}-${String(count + 1).padStart(4, '0')}`;
  }
  this.netSalary = Math.max(
    0,
    parseFloat(
      (
        (this.basicSalary || 0) +
        (this.allowances || 0) +
        (this.bonus || 0) +
        (this.attendanceAdjustments || 0) -
        (this.deductions || 0)
      ).toFixed(2)
    )
  );
  next();
});

salaryRecordSchema.index({ employeeType: 1, month: 1, year: 1 });
salaryRecordSchema.index({ trainer: 1, year: -1, month: -1 });
salaryRecordSchema.index({ staff: 1, year: -1, month: -1 });
salaryRecordSchema.index({ status: 1 });

module.exports = mongoose.model('SalaryRecord', salaryRecordSchema);
