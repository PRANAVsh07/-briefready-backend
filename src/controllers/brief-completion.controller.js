import { generateFinalBrief } from "../services/brief-generation.service.js";
import {
  getBriefCompletion,
  startBriefCompletion,
  updateBriefCompletion
} from "../services/brief-completion.service.js";

export const start = async (req, res, next) => {
  try {
    const completion = await startBriefCompletion(req.params.analysisId, req.user.id);
    res.status(201).json({
      success: true,
      message: "Brief completion is ready",
      data: { completion }
    });
  } catch (error) { next(error); }
};

export const getOne = async (req, res, next) => {
  try {
    const completion = await getBriefCompletion(req.params.analysisId, req.user.id);
    res.status(200).json({ success: true, data: { completion } });
  } catch (error) { next(error); }
};

export const update = async (req, res, next) => {
  try {
    const completion = await updateBriefCompletion(
      req.params.analysisId,
      req.user.id,
      req.validatedBody
    );
    res.status(200).json({
      success: true,
      message: "Brief completion saved",
      data: { completion }
    });
  } catch (error) { next(error); }
};

export const generateBrief = async (req, res, next) => {
  try {
    const brief = await generateFinalBrief(req.params.analysisId, req.user.id);
    res.status(201).json({
      success: true,
      message: "Final brief generated successfully",
      data: { brief }
    });
  } catch (error) { next(error); }
};
