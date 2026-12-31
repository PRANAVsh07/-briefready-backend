import mongoose from "mongoose";
import Brief from "../models/brief.model.js";
import { AppError } from "../utils/app-error.js";

const assertValidId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Brief not found", 404);
  }
};

const transitionBrief = async (ownerId, briefId, currentStatus, nextStatus, metadata = {}) => {
  assertValidId(briefId);

  const brief = await Brief.findOneAndUpdate(
    { _id: briefId, owner: ownerId, status: currentStatus },
    { $set: { status: nextStatus, ...metadata } },
    { new: true, runValidators: true }
  );

  if (brief) return brief;

  const existingBrief = await Brief.findOne({ _id: briefId, owner: ownerId });
  if (!existingBrief) throw new AppError("Brief not found", 404);

  throw new AppError(
    `Cannot move brief from "${existingBrief.status}" to "${nextStatus}"`,
    409
  );
};

export const createBrief = async (ownerId, data) => {
  return Brief.create({ ...data, owner: ownerId });
};

export const getBriefs = async (ownerId) => {
  return Brief.find({ owner: ownerId }).sort({ updatedAt: -1 });
};

export const getBriefById = async (ownerId, briefId) => {
  assertValidId(briefId);
  const brief = await Brief.findOne({ _id: briefId, owner: ownerId });
  if (!brief) throw new AppError("Brief not found", 404);
  return brief;
};

export const updateBrief = async (ownerId, briefId, data) => {
  assertValidId(briefId);
  const brief = await Brief.findOneAndUpdate(
    { _id: briefId, owner: ownerId, status: "draft" },
    { $set: data },
    { new: true, runValidators: true }
  );

  if (brief) return brief;

  const existingBrief = await Brief.findOne({ _id: briefId, owner: ownerId });
  if (!existingBrief) throw new AppError("Brief not found", 404);

  throw new AppError("Only draft briefs can be edited", 409);
};

export const submitBriefForReview = async (ownerId, briefId) => {
  return transitionBrief(ownerId, briefId, "draft", "under_review");
};

export const approveBrief = async (ownerId, briefId) => {
  return transitionBrief(ownerId, briefId, "under_review", "approved", {
    approvedAt: new Date(),
    approvedBy: ownerId
  });
};

export const deleteBrief = async (ownerId, briefId) => {
  assertValidId(briefId);
  const brief = await Brief.findOneAndDelete({ _id: briefId, owner: ownerId });
  if (!brief) throw new AppError("Brief not found", 404);
};
