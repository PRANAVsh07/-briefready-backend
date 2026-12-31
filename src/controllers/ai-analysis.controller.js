import { analyzeBriefRequest } from "../services/ai-analysis.service.js";

export const analyze = async (req, res, next) => {
  try {
    const analysis = await analyzeBriefRequest(req.validatedBody.originalRequest);

    res.status(200).json({
      success: true,
      message: "Request analyzed successfully",
      data: { analysis }
    });
  } catch (error) {
    next(error);
  }
};
