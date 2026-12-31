const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    paymentNumber: {
      type: String,
      unique: true,
      uppercase: true,
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    membership: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Membership',
    },
    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    paymentDate: {
      type: Date,
      required: [true, 'Payment date is required'],
      default: Date.now,
    },
    paymentMode: {
      type: String,
      enum: [
        'CASH',
        'UPI',
        'GOOGLE_PAY',
        'PHONEPE',
        'DEBIT_CARD',
        'CREDIT_CARD',
        'CARD',
        'BANK_TRANSFER',
        'PAYMENT_GATEWAY',
        'CHEQUE',
        'OTHER',
      ],
      required: [true, 'Payment mode is required'],
      default: 'CASH',
    },
    paymentType: {
      type: String,
      enum: ['FULL', 'PARTIAL', 'ADVANCE', 'REMAINING_BALANCE', 'REFUND'],
      default: 'FULL',
    },
    transactionId: String,
    status: {
      type: String,
      enum: ['SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'],
      default: 'SUCCESS',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    branch: {
      type: String,
      default: 'Main Branch',
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

// Auto-generate payment number
paymentSchema.pre('save', async function (next) {
  if (!this.paymentNumber) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(4, '0');
    
    this.paymentNumber = `PAY-${year}${month}-${sequence}`;
  }
  next();
});

paymentSchema.index({ paymentNumber: 1 });
paymentSchema.index({ member: 1 });
paymentSchema.index({ membership: 1 });
paymentSchema.index({ paymentDate: -1 });

module.exports = mongoose.model('GymPayment', paymentSchema);
