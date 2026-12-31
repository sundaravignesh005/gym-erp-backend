const mongoose = require('mongoose');

const trainerAssignmentSchema = new mongoose.Schema(
  {
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
      required: true,
    },
    assignedDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    unassignedDate: Date,
    isActive: {
      type: Boolean,
      default: true,
    },
    matchingScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    matchingDetails: {
      goalMatch: Number,
      experienceMatch: Number,
      availabilityMatch: Number,
      preferenceMatch: Number,
      workloadScore: Number,
    },
    assignmentReason: {
      type: String,
      enum: ['SMART_MATCH', 'MANUAL', 'MEMBER_REQUEST', 'REASSIGNMENT'],
      default: 'SMART_MATCH',
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // Will be used when auth is implemented
    },
    notes: String,
  },
  {
    timestamps: true,
  }
);

// Indexes
trainerAssignmentSchema.index({ member: 1, isActive: 1 });
trainerAssignmentSchema.index({ trainer: 1, isActive: 1 });
trainerAssignmentSchema.index({ assignedDate: -1 });

module.exports = mongoose.model('TrainerAssignment', trainerAssignmentSchema);
