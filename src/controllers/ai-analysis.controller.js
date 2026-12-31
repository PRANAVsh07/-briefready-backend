import { analyzeBriefRequest } from "../services/ai-analysis.service.js";

export const analyze = async (req, res, next) => {
  try {
    const { originalRequest, analysisId } = req.validatedBody;
    const result = await analyzeBriefRequest(
      originalRequest,
      req.user.id,
      analysisId
    );

    res.status(200).json({
      success: true,
      message: analysisId
        ? "Analysis regenerated successfully"
        : "Request analyzed successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};
