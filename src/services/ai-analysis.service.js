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

export const analyzeBriefRequest = async (originalRequest) => {
  const input = prepareAnalysisInput(originalRequest);
  const generatedContent = await generateGroqAnalysis(input.originalRequest);

  let parsedAnalysis;

  try {
    parsedAnalysis = JSON.parse(generatedContent);
  } catch {
    throw new AppError("AI analysis returned an invalid response", 502);
  }

  return validateAnalysisResult(parsedAnalysis);
};
