import Brief from "../models/brief.model.js";
import { AppError } from "../utils/app-error.js";

export const createBrief = async (ownerId, data) => {
  return Brief.create({ ...data, owner: ownerId });
};

export const getBriefs = async (ownerId) => {
  return Brief.find({ owner: ownerId }).sort({ updatedAt: -1 });
};

export const getBriefById = async (ownerId, briefId) => {
  const brief = await Brief.findOne({ _id: briefId, owner: ownerId });
  if (!brief) throw new AppError("Brief not found", 404);
  return brief;
};

export const updateBrief = async (ownerId, briefId, data) => {
  const brief = await Brief.findOneAndUpdate(
    { _id: briefId, owner: ownerId },
    { $set: data },
    { new: true, runValidators: true }
  );
  if (!brief) throw new AppError("Brief not found", 404);
  return brief;
};

export const deleteBrief = async (ownerId, briefId) => {
  const brief = await Brief.findOneAndDelete({ _id: briefId, owner: ownerId });
  if (!brief) throw new AppError("Brief not found", 404);
};
