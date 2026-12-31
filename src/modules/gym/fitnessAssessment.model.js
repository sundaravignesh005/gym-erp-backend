const mongoose = require('mongoose');

const fitnessAssessmentSchema = new mongoose.Schema(
  {
    assessmentCode: {
      type: String,
      unique: true,
      uppercase: true,
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
      required: false, // Optional - will be assigned after assessment completion
    },
    date: {
      type: Date,
      default: Date.now,
    },
    type: {
      type: String,
      enum: ['INITIAL', 'MONTHLY', 'QUARTERLY', 'ANNUAL'],
      default: 'MONTHLY',
    },
    measurements: {
      weight: Number,
      height: Number,
      bmi: Number, // auto-calculated
      bodyFatPercentage: Number,
      muscleMass: Number,
      chest: Number,
      waist: Number,
      hips: Number,
      arms: Number,
      thighs: Number,
    },
    fitnessTests: {
      pushUps: Number,
      sitUps: Number,
      plankDuration: Number, // in seconds
      vo2Max: Number,
      flexibilityScore: Number,
      gripStrength: Number,
    },
    fitnessGoals: [String],
    currentFitnessLevel: {
      type: String,
      enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
    },
    healthRisks: [String],
    recommendations: String,
    trainerNotes: String,
    nextAssessmentDate: Date,
    photos: {
      front: String,
      side: String,
      back: String,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-calculate BMI
fitnessAssessmentSchema.pre('save', async function (next) {
  // Calculate BMI if height and weight are provided
  if (this.measurements && this.measurements.height && this.measurements.weight) {
    const heightInMeters = this.measurements.height / 100;
    this.measurements.bmi = parseFloat(
      (this.measurements.weight / (heightInMeters * heightInMeters)).toFixed(2)
    );
  }

  // Auto-generate assessment code
  if (!this.assessmentCode) {
    const date = new Date(this.date);
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    const count = await this.constructor.countDocuments();
    const sequence = (count + 1).toString().padStart(3, '0');

    this.assessmentCode = `FA-${year}${month}${day}-${sequence}`;
  }

  next();
});

// Indexes
fitnessAssessmentSchema.index({ assessmentCode: 1 });
fitnessAssessmentSchema.index({ member: 1, date: -1 });
fitnessAssessmentSchema.index({ trainer: 1, date: -1 });
fitnessAssessmentSchema.index({ type: 1 });

module.exports = mongoose.model('FitnessAssessment', fitnessAssessmentSchema);
