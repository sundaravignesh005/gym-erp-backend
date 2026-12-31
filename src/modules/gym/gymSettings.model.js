const mongoose = require('mongoose');

const gymSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'DEFAULT',
    },
    gymName: {
      type: String,
      default: 'SmartERP Fitness & Gym',
    },
    tagline: {
      type: String,
      default: 'Strength • Wellness • Performance',
    },
    email: {
      type: String,
      default: 'billing@smarterp-gym.com',
    },
    phone: {
      type: String,
      default: '+91 98765 43210',
    },
    website: {
      type: String,
      default: 'https://smarterp-gym.com',
    },
    address: {
      type: String,
      default: '100 Fitness Avenue, Commercial Hub, Bengaluru - 560001',
    },
    gstNumber: {
      type: String,
      default: '29ABCDE1234F1Z5',
    },
    defaultTaxRate: {
      type: Number,
      default: 18,
      min: 0,
      max: 100,
    },
    currencySymbol: {
      type: String,
      default: '₹',
    },
    activateOnPartialPayment: {
      type: Boolean,
      default: true,
    },
    expiryReminderDays: {
      type: Number,
      default: 7,
    },
    branches: [
      {
        name: { type: String, required: true },
        code: { type: String, required: true },
        city: String,
        phone: String,
        isActive: { type: Boolean, default: true },
      },
    ],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('GymSettings', gymSettingsSchema);
