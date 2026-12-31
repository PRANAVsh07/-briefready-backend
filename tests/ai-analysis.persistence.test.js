import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";

const generateGroqAnalysis = jest.fn();
const create = jest.fn();
const findOne = jest.fn();

jest.unstable_mockModule("../src/services/groq.service.js", () => ({
  generateGroqAnalysis
}));
jest.unstable_mockModule("../src/models/ai-analysis.model.js", () => ({
  default: { create, findOne }
}));

const {
  analyzeBriefRequest
} = await import("../src/services/ai-analysis.service.js");

const ownerId = "65f000000000000000000001";
const analysisId = "65f000000000000000000002";
const validAnalysis = {
  summary: "A simple business website.",
  requirements: [],
  ambiguities: [],
  deliverables: ["Business website"],
  clarificationQuestions: []
};

const makeSavedAnalysis = (overrides = {}) => ({
  _id: analysisId,
  owner: ownerId,
  originalRequest: "Build a website for my small business",
  status: "pending_review",
  save: jest.fn().mockResolvedValue(undefined),
  ...validAnalysis,
  ...overrides
});

describe("AI analysis persistence service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    generateGroqAnalysis.mockResolvedValue(JSON.stringify(validAnalysis));
  });

  afterEach(() => jest.restoreAllMocks());

  test("creates a new pending analysis for the authenticated owner", async () => {
    create.mockResolvedValue({ _id: analysisId });

    const result = await analyzeBriefRequest(
      "  Build a website for my small business  ",
      ownerId
    );

    expect(result).toEqual({ analysisId, analysis: validAnalysis });
    expect(generateGroqAnalysis).toHaveBeenCalledWith(
      "Build a website for my small business"
    );
    expect(create).toHaveBeenCalledWith({
      owner: ownerId,
      originalRequest: "Build a website for my small business",
      ...validAnalysis
    });
    expect(findOne).not.toHaveBeenCalled();
  });

  test("does not save a new analysis when Groq returns invalid JSON", async () => {
    generateGroqAnalysis.mockResolvedValue("not JSON");

    await expect(
      analyzeBriefRequest("Build a website for my small business", ownerId)
    ).rejects.toMatchObject({ statusCode: 502 });

    expect(create).not.toHaveBeenCalled();
  });

  test("does not save a new analysis when Groq returns an invalid structure", async () => {
    generateGroqAnalysis.mockResolvedValue(JSON.stringify({ summary: "Incomplete" }));

    await expect(
      analyzeBriefRequest("Build a website for my small business", ownerId)
    ).rejects.toMatchObject({ statusCode: 502 });

    expect(create).not.toHaveBeenCalled();
  });

  test("requires a valid authenticated owner", async () => {
    await expect(
      analyzeBriefRequest("Build a website for my small business")
    ).rejects.toMatchObject({ statusCode: 401 });

    expect(generateGroqAnalysis).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("regenerates an existing analysis without creating another record", async () => {
    const existing = makeSavedAnalysis();
    findOne.mockResolvedValue(existing);

    const result = await analyzeBriefRequest(
      "ignored replacement request",
      ownerId,
      analysisId
    );

    expect(findOne).toHaveBeenCalledWith({ _id: analysisId, owner: ownerId });
    expect(generateGroqAnalysis).toHaveBeenCalledWith(existing.originalRequest);
    expect(existing.save).toHaveBeenCalledTimes(1);
    expect(existing.summary).toBe(validAnalysis.summary);
    expect(existing.status).toBe("pending_review");
    expect(create).not.toHaveBeenCalled();
    expect(result).toEqual({ analysisId, analysis: validAnalysis });
  });

  test("preserves the previous analysis if regeneration fails", async () => {
    const existing = makeSavedAnalysis({ summary: "Previous saved analysis" });
    findOne.mockResolvedValue(existing);
    generateGroqAnalysis.mockRejectedValue(
      Object.assign(new Error("Groq unavailable"), { statusCode: 503 })
    );

    await expect(
      analyzeBriefRequest(existing.originalRequest, ownerId, analysisId)
    ).rejects.toMatchObject({ statusCode: 503 });

    expect(existing.summary).toBe("Previous saved analysis");
    expect(existing.save).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("does not regenerate an analysis owned by another user", async () => {
    findOne.mockResolvedValue(null);

    await expect(
      analyzeBriefRequest("Build a website for my small business", ownerId, analysisId)
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(generateGroqAnalysis).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("does not regenerate an approved analysis", async () => {
    findOne.mockResolvedValue(makeSavedAnalysis({ status: "approved" }));

    await expect(
      analyzeBriefRequest("Build a website for my small business", ownerId, analysisId)
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(generateGroqAnalysis).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("rejects an invalid analysis ID", async () => {
    await expect(
      analyzeBriefRequest("Build a website for my small business", ownerId, "invalid")
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(findOne).not.toHaveBeenCalled();
    expect(generateGroqAnalysis).not.toHaveBeenCalled();
  });

  test("does not overwrite a saved analysis when the new AI response is invalid", async () => {
    const existing = makeSavedAnalysis({ summary: "Previous saved analysis" });
    findOne.mockResolvedValue(existing);
    generateGroqAnalysis.mockResolvedValue(JSON.stringify({ summary: "Invalid" }));

    await expect(
      analyzeBriefRequest(existing.originalRequest, ownerId, analysisId)
    ).rejects.toMatchObject({ statusCode: 502 });

    expect(existing.summary).toBe("Previous saved analysis");
    expect(existing.save).not.toHaveBeenCalled();
  });
});
