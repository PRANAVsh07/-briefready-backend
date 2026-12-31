import mongoose from "mongoose";
import AIAnalysis from "../models/ai-analysis.model.js";
import { validateAiAnalysis } from "../schemas/ai-analysis.schema.js";
import { generateGroqAnalysis } from "./groq.service.js";
import { AppError } from "../utils/app-error.js";

export const prepareAnalysisInput = (originalRequest) => {
  if (typeof originalRequest !== "string" || originalRequest.trim().length < 10) {
    throw new AppError("Original request must contain at least 10 characters", 400);
  }

  return {
    originalRequest: originalRequest.trim()
  };
};

export const validateAnalysisResult = (aiResponse) => {
  const result = validateAiAnalysis(aiResponse);

  if (!result.success) {
    throw new AppError("AI analysis returned an invalid response", 502);
  }

  return result.data;
};

const generateAnalysis = async (originalRequest) => {
  const generatedContent = await generateGroqAnalysis(originalRequest);

  let parsedAnalysis;

  try {
    parsedAnalysis = JSON.parse(generatedContent);
  } catch {
    throw new AppError("AI analysis returned an invalid response", 502);
  }

  return validateAnalysisResult(parsedAnalysis);
};

const validateAnalysisAccess = (analysisId, ownerId) => {
  if (!ownerId || !mongoose.Types.ObjectId.isValid(ownerId)) {
    throw new AppError("A valid authenticated user is required", 401);
  }

  if (!mongoose.Types.ObjectId.isValid(analysisId)) {
    throw new AppError("Invalid analysis ID", 400);
  }
};

export const getAnalysisById = async (analysisId, ownerId) => {
  validateAnalysisAccess(analysisId, ownerId);

  const analysis = await AIAnalysis.findOne({
    _id: analysisId,
    owner: ownerId
  });

  if (!analysis) {
    throw new AppError("Analysis not found", 404);
  }

  return analysis;
};

export const approveAnalysis = async (analysisId, ownerId) => {
  const analysis = await getAnalysisById(analysisId, ownerId);

  if (analysis.status !== "pending_review") {
    throw new AppError("Only analyses pending review can be approved", 409);
  }

  analysis.status = "approved";
  analysis.approvedAt = new Date();
  analysis.approvedBy = ownerId;
  await analysis.save();

  return analysis;
};

export const analyzeBriefRequest = async (originalRequest, ownerId, analysisId = null) => {
  const input = prepareAnalysisInput(originalRequest);

  if (!ownerId || !mongoose.Types.ObjectId.isValid(ownerId)) {
    throw new AppError("A valid authenticated user is required", 401);
  }

  if (!analysisId) {
    const analysis = await generateAnalysis(input.originalRequest);
    const savedAnalysis = await AIAnalysis.create({
      owner: ownerId,
      originalRequest: input.originalRequest,
      ...analysis
    });

    return {
      analysisId: savedAnalysis._id,
      analysis
    };
  }

  if (!mongoose.Types.ObjectId.isValid(analysisId)) {
    throw new AppError("Invalid analysis ID", 400);
  }

  const existingAnalysis = await AIAnalysis.findOne({
    _id: analysisId,
    owner: ownerId
  });

  if (!existingAnalysis) {
    throw new AppError("Analysis not found", 404);
  }

  if (existingAnalysis.status === "approved") {
    throw new AppError("Approved analyses cannot be regenerated", 409);
  }

  const analysis = await generateAnalysis(existingAnalysis.originalRequest);

  Object.assign(existingAnalysis, analysis);
  existingAnalysis.status = "pending_review";
  await existingAnalysis.save();

  return {
    analysisId: existingAnalysis._id,
    analysis
  };
};
