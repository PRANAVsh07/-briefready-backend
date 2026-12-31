import { beforeEach, describe, expect, jest, test } from "@jest/globals";

const findAnalysis = jest.fn();
const findCompletion = jest.fn();
const findBrief = jest.fn();
const createBrief = jest.fn();
const generateGroqBrief = jest.fn();

jest.unstable_mockModule("../src/models/ai-analysis.model.js", () => ({
  default: { findOne: findAnalysis }
}));
jest.unstable_mockModule("../src/models/brief-completion.model.js", () => ({
  default: { findOne: findCompletion }
}));
jest.unstable_mockModule("../src/models/brief.model.js", () => ({
  default: { findOne: findBrief, create: createBrief }
}));
jest.unstable_mockModule("../src/services/groq.service.js", () => ({
  generateGroqBrief
}));

const { generateFinalBrief } = await import("../src/services/brief-generation.service.js");

const ownerId = "65f000000000000000000001";
const analysisId = "65f000000000000000000002";
const analysis = {
  _id: analysisId,
  owner: ownerId,
  status: "approved",
  originalRequest: "Build a responsive portfolio website",
  summary: "A portfolio website for a photographer.",
  requirements: [{
    text: "Responsive portfolio",
    status: "confirmed",
    evidence: "responsive portfolio",
    reason: null,
    impact: null
  }],
  ambiguities: [{ text: "Gallery behavior" }],
  deliverables: ["Portfolio website", "Gallery"],
  clarificationQuestions: [{ question: "How should the gallery behave?", priority: "medium" }]
};
const completion = {
  status: "completed",
  items: [
    {
      question: "How should the gallery behave?",
      answer: "Client prefers a simple grid",
      answerStatus: "answered"
    },
    {
      question: "What image count is required?",
      answer: null,
      answerStatus: "unresolved"
    }
  ]
};
const generated = {
  title: "Photography Portfolio",
  summary: "A responsive photography portfolio with a gallery. Gallery behavior is a freelancer-provided suggestion awaiting client confirmation. Image count remains unresolved."
};

describe("final brief generation service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    findBrief.mockResolvedValue(null);
    findAnalysis.mockResolvedValue(analysis);
    findCompletion.mockResolvedValue(completion);
    generateGroqBrief.mockResolvedValue(JSON.stringify(generated));
    createBrief.mockImplementation(async (data) => ({ _id: "brief-id", ...data }));
  });

  test("generates and saves a final brief with source provenance", async () => {
    const result = await generateFinalBrief(analysisId, ownerId);

    expect(generateGroqBrief).toHaveBeenCalledWith(expect.objectContaining({
      originalRequest: analysis.originalRequest,
      freelancerAnswers: expect.arrayContaining([
        expect.objectContaining({
          answer: "Client prefers a simple grid",
          source: "freelancer_provided",
          confirmationStatus: "awaiting_client_confirmation"
        }),
        expect.objectContaining({ answerStatus: "unresolved" })
      ])
    }));
    expect(createBrief).toHaveBeenCalledWith(expect.objectContaining({
      sourceAnalysis: analysisId,
      owner: ownerId,
      title: generated.title,
      requirements: analysis.requirements,
      completionAnswers: expect.arrayContaining([
        expect.objectContaining({
          answer: "Client prefers a simple grid",
          source: "freelancer_provided",
          confirmationStatus: "awaiting_client_confirmation"
        }),
        expect.objectContaining({ answerStatus: "unresolved" })
      ])
    }));
    expect(result.title).toBe(generated.title);
  });

  test("returns an existing brief without calling Groq again", async () => {
    const existing = { _id: "existing-brief" };
    findBrief.mockResolvedValue(existing);

    await expect(generateFinalBrief(analysisId, ownerId)).resolves.toBe(existing);
    expect(generateGroqBrief).not.toHaveBeenCalled();
    expect(createBrief).not.toHaveBeenCalled();
  });

  test("rejects an invalid analysis ID", async () => {
    await expect(generateFinalBrief("invalid", ownerId)).rejects.toMatchObject({ statusCode: 400 });
    expect(findAnalysis).not.toHaveBeenCalled();
  });

  test("rejects a missing analysis", async () => {
    findAnalysis.mockResolvedValue(null);
    await expect(generateFinalBrief(analysisId, ownerId)).rejects.toMatchObject({ statusCode: 404 });
  });

  test("requires an approved analysis", async () => {
    findAnalysis.mockResolvedValue({ ...analysis, status: "pending_review" });
    await expect(generateFinalBrief(analysisId, ownerId)).rejects.toMatchObject({ statusCode: 409 });
    expect(findCompletion).not.toHaveBeenCalled();
  });

  test("requires a saved completion", async () => {
    findCompletion.mockResolvedValue(null);
    await expect(generateFinalBrief(analysisId, ownerId)).rejects.toMatchObject({ statusCode: 404 });
  });

  test("requires completion to be marked completed", async () => {
    findCompletion.mockResolvedValue({ ...completion, status: "in_progress" });
    await expect(generateFinalBrief(analysisId, ownerId)).rejects.toMatchObject({ statusCode: 409 });
    expect(generateGroqBrief).not.toHaveBeenCalled();
  });

  test("rejects an answered item without an answer", async () => {
    findCompletion.mockResolvedValue({
      ...completion,
      items: [{ question: "Question", answer: null, answerStatus: "answered" }]
    });
    await expect(generateFinalBrief(analysisId, ownerId)).rejects.toMatchObject({ statusCode: 400 });
    expect(generateGroqBrief).not.toHaveBeenCalled();
  });

  test("does not save a brief when Groq fails", async () => {
    generateGroqBrief.mockRejectedValue(Object.assign(new Error("AI unavailable"), { statusCode: 503 }));
    await expect(generateFinalBrief(analysisId, ownerId)).rejects.toMatchObject({ statusCode: 503 });
    expect(createBrief).not.toHaveBeenCalled();
  });

  test("does not save a brief when Groq returns malformed JSON", async () => {
    generateGroqBrief.mockResolvedValue("not json");
    await expect(generateFinalBrief(analysisId, ownerId)).rejects.toMatchObject({ statusCode: 502 });
    expect(createBrief).not.toHaveBeenCalled();
  });

  test("does not save a brief when generated content is invalid", async () => {
    generateGroqBrief.mockResolvedValue(JSON.stringify({ title: "x", summary: "" }));
    await expect(generateFinalBrief(analysisId, ownerId)).rejects.toMatchObject({ statusCode: 502 });
    expect(createBrief).not.toHaveBeenCalled();
  });

  test("returns an already-created brief if a concurrent request hits the unique index", async () => {
    const existing = { _id: "existing-after-race" };
    createBrief.mockRejectedValue({ code: 11000 });
    findBrief.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);

    await expect(generateFinalBrief(analysisId, ownerId)).resolves.toBe(existing);
  });
});
