const mongoose = require('mongoose');

const aiInsightSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['BUSINESS_QUERY', 'CRM_ASSISTANT', 'RETENTION', 'REVENUE'],
      required: true,
    },
    prompt: String,
    title: String,
    summary: String,
    data: mongoose.Schema.Types.Mixed,
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

aiInsightSchema.index({ category: 1, createdAt: -1 });

module.exports = mongoose.model('AiInsight', aiInsightSchema);
