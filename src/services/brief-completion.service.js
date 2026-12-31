import mongoose from "mongoose";
import AIAnalysis from "../models/ai-analysis.model.js";
import BriefCompletion from "../models/brief-completion.model.js";
import { AppError } from "../utils/app-error.js";

const validateOwner = (ownerId) => {
  if (!ownerId || !mongoose.Types.ObjectId.isValid(ownerId)) {
    throw new AppError("A valid authenticated user is required", 401);
  }
};

const buildCompletionItems = (analysis) => {
  const questions = analysis.clarificationQuestions.map((item) => item.question);
  const items = [...questions];

  for (const requirement of analysis.requirements) {
    if (requirement.status === "confirmed") continue;

    const alreadyCovered = items.some((question) =>
      question.toLowerCase().includes(requirement.text.toLowerCase()) ||
      requirement.text.toLowerCase().includes(question.toLowerCase())
    );

    if (!alreadyCovered) {
      items.push(requirement.text);
    }
  }

  return items.map((question) => ({
    question,
    inputType: "text",
    options: [],
    answer: null,
    answerStatus: "unresolved",
    source: "freelancer_provided",
    confirmationStatus: "awaiting_client_confirmation"
  }));
};

export const startBriefCompletion = async (analysisId, ownerId) => {
  validateOwner(ownerId);

  if (!mongoose.Types.ObjectId.isValid(analysisId)) {
    throw new AppError("Invalid analysis ID", 400);
  }

  const analysis = await AIAnalysis.findOne({ _id: analysisId, owner: ownerId });

  if (!analysis) {
    throw new AppError("Analysis not found", 404);
  }

  if (analysis.status !== "approved") {
    throw new AppError("Analysis must be approved before completing the brief", 409);
  }

  const existing = await BriefCompletion.findOne({
    analysis: analysisId,
    owner: ownerId
  });

  if (existing) return existing;

  try {
    return await BriefCompletion.create({
      analysis: analysisId,
      owner: ownerId,
      items: buildCompletionItems(analysis)
    });
  } catch (error) {
    // Another request may have created the unique analysis record first.
    if (error.code === 11000) {
      const savedCompletion = await BriefCompletion.findOne({
        analysis: analysisId,
        owner: ownerId
      });
      if (savedCompletion) return savedCompletion;
    }

    throw error;
  }
};

export const getBriefCompletion = async (analysisId, ownerId) => {
  validateOwner(ownerId);

  if (!mongoose.Types.ObjectId.isValid(analysisId)) {
    throw new AppError("Invalid analysis ID", 400);
  }

  const completion = await BriefCompletion.findOne({
    analysis: analysisId,
    owner: ownerId
  });

  if (!completion) {
    throw new AppError("Brief completion not found", 404);
  }

  return completion;
};

export const updateBriefCompletion = async (analysisId, ownerId, updates) => {
  const completion = await getBriefCompletion(analysisId, ownerId);

  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    throw new AppError("Invalid completion updates", 400);
  }

  if (updates.status !== undefined) {
    if (!["in_progress", "completed"].includes(updates.status)) {
      throw new AppError("Invalid completion status", 400);
    }
    completion.status = updates.status;
  }

  if (updates.items !== undefined) {
    if (!Array.isArray(updates.items)) {
      throw new AppError("Completion items must be an array", 400);
    }

    for (const update of updates.items) {
      if (
        !update ||
        typeof update !== "object" ||
        typeof update.itemId !== "string" ||
        !mongoose.Types.ObjectId.isValid(update.itemId)
      ) {
        throw new AppError("Invalid completion item", 400);
      }

      const item = completion.items.id(update.itemId);
      if (!item) throw new AppError("Invalid completion item", 400);

      if (
        update.answer !== undefined &&
        update.answer !== null &&
        (typeof update.answer !== "string" || update.answer.length > 5000)
      ) {
        throw new AppError("Answer must be a string of at most 5000 characters", 400);
      }

      if (
        update.answerStatus !== undefined &&
        !["answered", "unresolved"].includes(update.answerStatus)
      ) {
        throw new AppError("Invalid answer status", 400);
      }

      const nextAnswer =
        update.answer !== undefined
          ? update.answer?.trim() || null
          : update.answerStatus === "unresolved"
            ? null
            : item.answer;
      const nextAnswerStatus =
        update.answerStatus !== undefined
          ? update.answerStatus
          : update.answer !== undefined
            ? nextAnswer ? "answered" : "unresolved"
            : item.answerStatus;

      if (nextAnswerStatus === "answered" && !nextAnswer) {
        throw new AppError("Answered completion items must contain an answer", 400);
      }

      if (nextAnswerStatus === "unresolved" && nextAnswer) {
        throw new AppError("Unresolved completion items cannot contain an answer", 400);
      }

      if (update.answer !== undefined || update.answerStatus === "unresolved") {
        item.answer = nextAnswer;
      }
      if (update.answerStatus !== undefined || update.answer !== undefined) {
        item.answerStatus = nextAnswerStatus;
      }
    }
  }

  await completion.save();
  return completion;
};
