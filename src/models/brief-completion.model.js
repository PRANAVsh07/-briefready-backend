import mongoose from "mongoose";

const completionItemSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 2000 },
    inputType: {
      type: String,
      enum: ["text", "choice"],
      default: "text",
      required: true
    },
    options: { type: [String], default: [] },
    answer: { type: String, trim: true, maxlength: 5000, default: null },
    answerStatus: {
      type: String,
      enum: ["answered", "unresolved"],
      default: "unresolved",
      required: true
    },
    source: {
      type: String,
      enum: ["freelancer_provided"],
      default: "freelancer_provided",
      required: true
    },
    confirmationStatus: {
      type: String,
      enum: ["awaiting_client_confirmation"],
      default: "awaiting_client_confirmation",
      required: true
    }
  },
  { _id: true }
);

const briefCompletionSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    analysis: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AIAnalysis",
      required: true,
      unique: true,
      index: true
    },
    items: { type: [completionItemSchema], default: [] },
    status: {
      type: String,
      enum: ["in_progress", "completed"],
      default: "in_progress",
      required: true
    }
  },
  { timestamps: true }
);

const BriefCompletion =
  mongoose.models.BriefCompletion ||
  mongoose.model("BriefCompletion", briefCompletionSchema);

export default BriefCompletion;
