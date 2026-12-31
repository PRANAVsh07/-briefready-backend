import { validateAiAnalysis } from "../schemas/ai-analysis.schema.js";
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
  prepareAnalysisInput(originalRequest);

  throw new AppError("Groq integration is not configured yet", 503);
};
