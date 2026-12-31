import { beforeEach, describe, expect, jest, test } from "@jest/globals";

const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockFindOneAndUpdate = jest.fn();
const mockFindOneAndDelete = jest.fn();

jest.unstable_mockModule("../src/models/brief.model.js", () => ({
  default: {
    create: mockCreate,
    find: mockFind,
    findOne: mockFindOne,
    findOneAndUpdate: mockFindOneAndUpdate,
    findOneAndDelete: mockFindOneAndDelete
  }
}));

const {
  createBrief,
  getBriefs,
  getBriefById,
  updateBrief,
  deleteBrief,
  submitBriefForReview,
  approveBrief
} = await import("../src/services/brief.service.js");

describe("brief service", () => {
  const ownerId = "65f000000000000000000001";
  const briefId = "65f000000000000000000002";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("creates a brief with the authenticated user as owner", async () => {
    const data = { title: "Website redesign" };
    const created = { _id: briefId, ...data, owner: ownerId };
    mockCreate.mockResolvedValue(created);

    await expect(createBrief(ownerId, data)).resolves.toBe(created);
    expect(mockCreate).toHaveBeenCalledWith({ ...data, owner: ownerId });
  });

  test("lists only briefs belonging to the authenticated user", async () => {
    const briefs = [{ _id: briefId, owner: ownerId }];
    const sort = jest.fn().mockResolvedValue(briefs);
    mockFind.mockReturnValue({ sort });

    await expect(getBriefs(ownerId)).resolves.toBe(briefs);
    expect(mockFind).toHaveBeenCalledWith({ owner: ownerId });
    expect(sort).toHaveBeenCalledWith({ updatedAt: -1 });
  });

  test("retrieves a brief using both its ID and owner ID", async () => {
    const brief = { _id: briefId, owner: ownerId };
    mockFindOne.mockResolvedValue(brief);

    await expect(getBriefById(ownerId, briefId)).resolves.toBe(brief);
    expect(mockFindOne).toHaveBeenCalledWith({ _id: briefId, owner: ownerId });
  });

  test("does not expose a brief owned by another user", async () => {
    mockFindOne.mockResolvedValue(null);

    await expect(getBriefById(ownerId, briefId)).rejects.toMatchObject({
      statusCode: 404,
      message: "Brief not found"
    });
    expect(mockFindOne).toHaveBeenCalledWith({ _id: briefId, owner: ownerId });
  });

  test("rejects malformed brief IDs", async () => {
    await expect(getBriefById(ownerId, "not-an-object-id")).rejects.toMatchObject({
      statusCode: 404
    });
    expect(mockFindOne).not.toHaveBeenCalled();
  });

  test("updates only a brief owned by the authenticated user", async () => {
    const updated = { _id: briefId, owner: ownerId, title: "New title" };
    mockFindOneAndUpdate.mockResolvedValue(updated);

    await expect(updateBrief(ownerId, briefId, { title: "New title" })).resolves.toBe(updated);
    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { _id: briefId, owner: ownerId },
      { $set: {
        title: "New title",
        status: "draft",
        approvedAt: null,
        approvedBy: null
      } },
      { new: true, runValidators: true }
    );
  });

  test("returns not found when updating another user's brief", async () => {
    mockFindOneAndUpdate.mockResolvedValue(null);

    await expect(updateBrief(ownerId, briefId, { title: "Changed" })).rejects.toMatchObject({
      statusCode: 404
    });
  });

  test.each(["under_review", "approved"])(
    "prevents editing a brief with status %s",
    async (status) => {
      mockFindOneAndUpdate.mockResolvedValue(null);
      mockFindOne.mockResolvedValue({ _id: briefId, owner: ownerId, status });

      await expect(
        updateBrief(ownerId, briefId, { title: "Changed" })
      ).rejects.toMatchObject({
        statusCode: 409,
        message: "Only draft briefs can be edited"
      });

      expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
        { _id: briefId, owner: ownerId, status: "draft" },
        { $set: { title: "Changed" } },
        { new: true, runValidators: true }
      );
    }
  );

  test("submits a draft brief for review using an owner-scoped conditional update", async () => {
    const reviewed = { _id: briefId, owner: ownerId, status: "under_review" };
    mockFindOneAndUpdate.mockResolvedValue(reviewed);

    await expect(submitBriefForReview(ownerId, briefId)).resolves.toBe(reviewed);
    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { _id: briefId, owner: ownerId, status: "draft" },
      { $set: { status: "under_review" } },
      { new: true, runValidators: true }
    );
  });

  test("rejects an invalid lifecycle transition with conflict", async () => {
    mockFindOneAndUpdate.mockResolvedValue(null);
    mockFindOne.mockResolvedValue({ _id: briefId, owner: ownerId, status: "approved" });

    await expect(submitBriefForReview(ownerId, briefId)).rejects.toMatchObject({
      statusCode: 409
    });
  });

  test("records approval time and approving owner", async () => {
    const approved = { _id: briefId, owner: ownerId, status: "approved" };
    mockFindOneAndUpdate.mockResolvedValue(approved);

    await expect(approveBrief(ownerId, briefId)).resolves.toBe(approved);
    const [filter, update] = mockFindOneAndUpdate.mock.calls[0];
    expect(filter).toEqual({ _id: briefId, owner: ownerId, status: "under_review" });
    expect(update.$set.status).toBe("approved");
    expect(update.$set.approvedAt).toBeInstanceOf(Date);
    expect(update.$set.approvedBy).toBe(ownerId);
  });

  test("resets approval metadata and status when a brief is edited", async () => {
    mockFindOneAndUpdate.mockResolvedValue({ _id: briefId, status: "draft" });

    await updateBrief(ownerId, briefId, { title: "Revised title" });

    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { _id: briefId, owner: ownerId },
      { $set: {
        title: "Revised title",
        status: "draft",
        approvedAt: null,
        approvedBy: null
      } },
      { new: true, runValidators: true }
    );
  });

  test("returns not found for a lifecycle action on another user's brief", async () => {
    mockFindOneAndUpdate.mockResolvedValue(null);
    mockFindOne.mockResolvedValue(null);

    await expect(approveBrief(ownerId, briefId)).rejects.toMatchObject({
      statusCode: 404
    });
  });

  test("deletes only a brief owned by the authenticated user", async () => {
    mockFindOneAndDelete.mockResolvedValue({ _id: briefId, owner: ownerId });

    await expect(deleteBrief(ownerId, briefId)).resolves.toBeUndefined();
    expect(mockFindOneAndDelete).toHaveBeenCalledWith({ _id: briefId, owner: ownerId });
  });

  test("returns not found when deleting another user's brief", async () => {
    mockFindOneAndDelete.mockResolvedValue(null);

    await expect(deleteBrief(ownerId, briefId)).rejects.toMatchObject({
      statusCode: 404
    });
  });
});
