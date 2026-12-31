import {
  analyzeBriefRequest,
  approveAnalysis,
  getAnalysisById
} from "../services/ai-analysis.service.js";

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

export const getAnalysis = async (req, res, next) => {
  try {
    const analysis = await getAnalysisById(req.params.analysisId, req.user.id);

    res.status(200).json({
      success: true,
      message: "Analysis retrieved successfully",
      data: { analysis }
    });
  } catch (error) {
    next(error);
  }
};

export const approve = async (req, res, next) => {
  try {
    const analysis = await approveAnalysis(req.params.analysisId, req.user.id);

    res.status(200).json({
      success: true,
      message: "Analysis approved successfully",
      data: { analysis }
    });
  } catch (error) {
    next(error);
  }
};
