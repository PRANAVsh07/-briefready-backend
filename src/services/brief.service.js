import mongoose from "mongoose";
import Brief from "../models/brief.model.js";
import { AppError } from "../utils/app-error.js";

const assertValidId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Brief not found", 404);
  }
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
    { _id: briefId, owner: ownerId },
    { $set: data },
    { new: true, runValidators: true }
  );
  if (!brief) throw new AppError("Brief not found", 404);
  return brief;
};

export const deleteBrief = async (ownerId, briefId) => {
  assertValidId(briefId);
  const brief = await Brief.findOneAndDelete({ _id: briefId, owner: ownerId });
  if (!brief) throw new AppError("Brief not found", 404);
};
