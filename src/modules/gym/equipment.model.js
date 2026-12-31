const mongoose = require('mongoose');

const equipmentSchema = new mongoose.Schema(
  {
    equipmentCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Equipment name is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: ['CARDIO', 'STRENGTH', 'FUNCTIONAL', 'FREE_WEIGHTS', 'OTHER'],
      required: [true, 'Category is required'],
    },
    manufacturer: String,
    model: String,
    purchaseDate: Date,
    purchasePrice: {
      type: Number,
      min: [0, 'Purchase price cannot be negative'],
    },
    warranty: {
      startDate: Date,
      endDate: Date,
      details: String,
    },
    condition: {
      type: String,
      enum: ['EXCELLENT', 'GOOD', 'FAIR', 'NEEDS_REPAIR', 'OUT_OF_SERVICE'],
      default: 'GOOD',
    },
    lastMaintenanceDate: Date,
    nextMaintenanceDate: Date,
    maintenanceHistory: [
      {
        date: Date,
        description: String,
        cost: Number,
        performedBy: String,
      },
    ],
    location: String,
    isAvailable: {
      type: Boolean,
      default: true,
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

// Auto-generate equipment code
equipmentSchema.pre('save', async function (next) {
  if (!this.equipmentCode) {
    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(4, '0');
    
    this.equipmentCode = `EQ-${sequence}`;
  }
  next();
});

equipmentSchema.index({ equipmentCode: 1 });
equipmentSchema.index({ category: 1 });
equipmentSchema.index({ condition: 1 });

module.exports = mongoose.model('Equipment', equipmentSchema);
