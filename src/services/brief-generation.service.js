import mongoose from "mongoose";
import AIAnalysis from "../models/ai-analysis.model.js";
import BriefCompletion from "../models/brief-completion.model.js";
import Brief from "../models/brief.model.js";
import { generateGroqBrief } from "./groq.service.js";
import { validateGeneratedBrief } from "../schemas/generated-brief.schema.js";
import { AppError } from "../utils/app-error.js";

const validateId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid analysis ID", 400);
  }
};

export const generateFinalBrief = async (analysisId, ownerId) => {
  if (!ownerId || !mongoose.Types.ObjectId.isValid(ownerId)) {
    throw new AppError("A valid authenticated user is required", 401);
  }
  validateId(analysisId);

  const existingBrief = await Brief.findOne({ sourceAnalysis: analysisId, owner: ownerId });
  if (existingBrief) return existingBrief;

  const analysis = await AIAnalysis.findOne({ _id: analysisId, owner: ownerId });
  if (!analysis) throw new AppError("Analysis not found", 404);
  if (analysis.status !== "approved") {
    throw new AppError("Analysis must be approved before generating a brief", 409);
  }

  const completion = await BriefCompletion.findOne({ analysis: analysisId, owner: ownerId });
  if (!completion) throw new AppError("Brief completion not found", 404);
  if (completion.status !== "completed") {
    throw new AppError("Complete the guided brief before generating the final brief", 409);
  }

  for (const item of completion.items) {
    if (item.answerStatus === "answered" && !item.answer?.trim()) {
      throw new AppError("Answered completion items must contain an answer", 400);
    }
  }

  const generatedContent = await generateGroqBrief({
    originalRequest: analysis.originalRequest,
    analysis: {
      summary: analysis.summary,
      requirements: analysis.requirements,
      ambiguities: analysis.ambiguities,
      deliverables: analysis.deliverables,
      clarificationQuestions: analysis.clarificationQuestions
    },
    freelancerAnswers: completion.items.map((item) => ({
      question: item.question,
      answer: item.answer,
      answerStatus: item.answerStatus,
      source: "freelancer_provided",
      confirmationStatus: "awaiting_client_confirmation"
    }))
  });

  let parsed;
  try {
    parsed = JSON.parse(generatedContent);
  } catch {
    throw new AppError("AI brief generation returned invalid JSON", 502);
  }

  const validation = validateGeneratedBrief(parsed);
  if (!validation.success) {
    throw new AppError("AI brief generation returned invalid content", 502);
  }

  const requirements = analysis.requirements.map((item) => ({
    text: item.text,
    status: item.status,
    evidence: item.evidence,
    reason: item.reason,
    impact: item.impact
  }));

  const completionAnswers = completion.items.map((item) => ({
    question: item.question,
    answer: item.answer,
    answerStatus: item.answerStatus,
    source: "freelancer_provided",
    confirmationStatus: "awaiting_client_confirmation"
  }));

  try {
    return await Brief.create({
      sourceAnalysis: analysis._id,
      owner: ownerId,
      title: validation.data.title,
      originalRequest: analysis.originalRequest,
      summary: validation.data.summary,
      scope: { included: analysis.deliverables, excluded: [] },
      deliverables: analysis.deliverables,
      requirements,
      ambiguities: analysis.ambiguities.map((item) => item.text),
      clarificationQuestions: analysis.clarificationQuestions,
      constraints: [],
      timeline: null,
      budget: null,
      completionAnswers
    });
  } catch (error) {
    if (error.code === 11000) {
      const savedBrief = await Brief.findOne({ sourceAnalysis: analysisId, owner: ownerId });
      if (savedBrief) return savedBrief;
    }
    throw error;
  }
};
