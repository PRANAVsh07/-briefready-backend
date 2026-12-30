import mongoose from "mongoose";

const briefSchema = new mongoose.Schema(
  {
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
    requirements: { type: [String], default: [] },
    clarificationQuestions: { type: [String], default: [] },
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
