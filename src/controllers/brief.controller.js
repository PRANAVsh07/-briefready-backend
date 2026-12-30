import {
  approveBrief,
  createBrief,
  deleteBrief,
  getBriefById,
  getBriefs,
  submitBriefForReview,
  updateBrief
} from "../services/brief.service.js";

export const create = async (req, res, next) => {
  try {
    const brief = await createBrief(req.user.id, req.validatedBody);
    res.status(201).json({ success: true, message: "Brief created successfully", data: { brief } });
  } catch (error) { next(error); }
};

export const list = async (req, res, next) => {
  try {
    const briefs = await getBriefs(req.user.id);
    res.status(200).json({ success: true, data: { briefs } });
  } catch (error) { next(error); }
};

export const getOne = async (req, res, next) => {
  try {
    const brief = await getBriefById(req.user.id, req.params.id);
    res.status(200).json({ success: true, data: { brief } });
  } catch (error) { next(error); }
};

export const update = async (req, res, next) => {
  try {
    const brief = await updateBrief(req.user.id, req.params.id, req.validatedBody);
    res.status(200).json({ success: true, message: "Brief updated successfully", data: { brief } });
  } catch (error) { next(error); }
};

export const submitForReview = async (req, res, next) => {
  try {
    const brief = await submitBriefForReview(req.user.id, req.params.id);
    res.status(200).json({ success: true, message: "Brief submitted for review", data: { brief } });
  } catch (error) { next(error); }
};

export const approve = async (req, res, next) => {
  try {
    const brief = await approveBrief(req.user.id, req.params.id);
    res.status(200).json({ success: true, message: "Brief approved successfully", data: { brief } });
  } catch (error) { next(error); }
};

export const remove = async (req, res, next) => {
  try {
    await deleteBrief(req.user.id, req.params.id);
    res.status(200).json({ success: true, message: "Brief deleted successfully" });
  } catch (error) { next(error); }
};
