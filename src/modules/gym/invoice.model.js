const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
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
    planName: String,
    membershipDuration: String,
    startDate: Date,
    expiryDate: Date,
    registrationFee: {
      type: Number,
      default: 0,
    },
    membershipAmount: {
      type: Number,
      default: 0,
    },
    invoiceDate: {
      type: Date,
      default: Date.now,
    },
    dueDate: Date,
    items: [
      {
        description: {
          type: String,
          required: true,
        },
        itemType: {
          type: String,
          enum: ['MEMBERSHIP', 'REGISTRATION_FEE', 'PT_PACKAGE', 'ASSESSMENT', 'OTHER'],
        },
        relatedId: mongoose.Schema.Types.ObjectId,
        quantity: {
          type: Number,
          default: 1,
          min: 1,
        },
        unitPrice: {
          type: Number,
          required: true,
        },
        amount: {
          type: Number,
          required: true,
        },
      },
    ],
    subtotal: Number,
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    taxAmount: Number,
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountReason: String,
    totalAmount: Number,
    status: {
      type: String,
      enum: ['DRAFT', 'SENT', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED'],
      default: 'DRAFT',
    },
    paidDate: Date,
    paidAmount: {
      type: Number,
      default: 0,
    },
    pendingAmount: {
      type: Number,
      default: 0,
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
    },
    transactionId: String,
    notes: String,
    pdfUrl: String,
    branch: {
      type: String,
      default: 'Main Branch',
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate invoice number and calculate totals
invoiceSchema.pre('save', async function (next) {
  // Generate invoice number
  if (!this.invoiceNumber) {
    const date = new Date(this.invoiceDate);
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');

    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(4, '0');

    this.invoiceNumber = `INV-${year}${month}-${sequence}`;
  }

  // Calculate subtotal
  if (this.items && this.items.length > 0) {
    this.subtotal = this.items.reduce((sum, item) => {
      item.amount = item.quantity * item.unitPrice;
      return sum + item.amount;
    }, 0);
  } else {
    this.subtotal = 0;
  }

  // Calculate tax amount on taxable subtotal after discount
  const taxable = Math.max(0, this.subtotal - (this.discount || 0));
  this.taxAmount = parseFloat(((taxable * (this.taxRate || 0)) / 100).toFixed(2));

  // Calculate total amount
  this.totalAmount = parseFloat((taxable + this.taxAmount).toFixed(2));

  // Calculate pending amount and enforce partial payment rules
  const paid = this.paidAmount || 0;
  this.pendingAmount = parseFloat(Math.max(0, this.totalAmount - paid).toFixed(2));

  if (this.status !== 'CANCELLED' && this.status !== 'DRAFT') {
    if (this.totalAmount > 0 && paid >= this.totalAmount) {
      this.status = 'PAID';
      if (!this.paidDate) this.paidDate = new Date();
    } else if (paid > 0 && paid < this.totalAmount) {
      this.status = 'PARTIALLY_PAID';
    }
  }

  // Auto-update status to OVERDUE if past due date
  if (
    this.dueDate &&
    new Date() > this.dueDate &&
    (this.status === 'SENT' || this.status === 'PARTIALLY_PAID') &&
    this.pendingAmount > 0
  ) {
    this.status = 'OVERDUE';
  }

  next();
});

// Indexes
invoiceSchema.index({ invoiceNumber: 1 });
invoiceSchema.index({ member: 1, invoiceDate: -1 });
invoiceSchema.index({ status: 1 });
invoiceSchema.index({ dueDate: 1 });

module.exports = mongoose.model('Invoice', invoiceSchema);
