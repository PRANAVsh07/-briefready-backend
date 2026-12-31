import mongoose from "mongoose";

const requirementSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ["confirmed", "unclear", "missing"],
      required: true
    },
    evidence: { type: String, trim: true, maxlength: 2000, default: null },
    reason: { type: String, trim: true, maxlength: 2000, default: null },
    impact: { type: String, trim: true, maxlength: 2000, default: null }
  },
  { _id: false }
);

const ambiguitySchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    evidence: { type: String, trim: true, maxlength: 2000, default: null },
    reason: { type: String, required: true, trim: true, maxlength: 2000 },
    impact: { type: String, required: true, trim: true, maxlength: 2000 }
  },
  { _id: false }
);

const clarificationQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 2000 },
    priority: {
      type: String,
      enum: ["high", "medium", "low"],
      required: true
    }
  },
  { _id: false }
);

const aiAnalysisSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    originalRequest: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000
    },
    summary: { type: String, required: true, trim: true, maxlength: 5000 },
    requirements: { type: [requirementSchema], default: [] },
    ambiguities: { type: [ambiguitySchema], default: [] },
    deliverables: { type: [String], default: [] },
    clarificationQuestions: {
      type: [clarificationQuestionSchema],
      default: []
    },
    status: {
      type: String,
      enum: ["pending_review", "approved"],
      default: "pending_review",
      index: true
    },
    approvedAt: { type: Date, default: null },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

const AIAnalysis =
  mongoose.models.AIAnalysis || mongoose.model("AIAnalysis", aiAnalysisSchema);

export default AIAnalysis;
