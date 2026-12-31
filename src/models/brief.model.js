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

const completionAnswerSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 2000 },
    answer: { type: String, trim: true, maxlength: 5000, default: null },
    answerStatus: {
      type: String,
      enum: ["answered", "unresolved"],
      required: true
    },
    source: {
      type: String,
      enum: ["freelancer_provided"],
      required: true
    },
    confirmationStatus: {
      type: String,
      enum: ["awaiting_client_confirmation"],
      required: true
    }
  },
  { _id: false }
);

const briefSchema = new mongoose.Schema(
  {
    sourceAnalysis: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AIAnalysis",
      default: null,
      unique: true,
      sparse: true
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    originalRequest: { type: String, required: true, trim: true, maxlength: 20000 },
    summary: { type: String, required: true, trim: true, maxlength: 5000 },
    scope: {
      included: { type: [String], default: [] },
      excluded: { type: [String], default: [] }
    },
    deliverables: { type: [String], default: [] },
    requirements: { type: [requirementSchema], default: [] },
    ambiguities: { type: [String], default: [] },
    clarificationQuestions: { type: [clarificationQuestionSchema], default: [] },
    completionAnswers: { type: [completionAnswerSchema], default: [] },
    constraints: { type: [String], default: [] },
    timeline: { type: String, default: null, maxlength: 500 },
    budget: { type: String, default: null, maxlength: 500 },
    status: {
      type: String,
      enum: ["draft", "under_review", "approved"],
      default: "draft",
      index: true
    },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
  },
  { timestamps: true }
);

const Brief = mongoose.models.Brief || mongoose.model("Brief", briefSchema);

export default Brief;
