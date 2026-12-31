import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test
} from "@jest/globals";
const create = jest.fn();
const findOne = jest.fn();
jest.unstable_mockModule("../src/models/ai-analysis.model.js", () => ({
  default: { create, findOne }
}));

const {
  analyzeBriefRequest,
  approveAnalysis,
  getAnalysisById,
  prepareAnalysisInput,
  validateAnalysisResult
} = await import("../src/services/ai-analysis.service.js");

const originalFetch = global.fetch;
const ownerId = "65f000000000000000000001";
const originalApiKey = process.env.GROQ_API_KEY;

const validAnalysis = {
  summary: "An e-commerce website for purchasing products.",
  requirements: [
    {
      text: "Users can browse and purchase products.",
      status: "confirmed",
      evidence: "users can buy products",
      reason: null,
      impact: null
    },
    {
      text: "Shipping requirements",
      status: "missing",
      evidence: null,
      reason: "The client did not mention delivery arrangements.",
      impact: "Delivery scope and costs cannot be estimated."
    }
  ],
  ambiguities: [
    {
      text: "Admin panel functionality",
      evidence: "admin panel",
      reason: "The client mentioned an admin panel but did not describe its functionality.",
      impact: "The required features and development effort cannot be estimated."
    }
  ],
  deliverables: ["E-commerce website"],
  clarificationQuestions: [
    {
      question: "How should products be delivered?",
      priority: "high"
    }
  ]
};

describe("AI analysis service", () => {
  beforeEach(() => {
    process.env.GROQ_API_KEY = "test-groq-key";
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        choices: [
          { message: { content: JSON.stringify(validAnalysis) } }
        ]
      })
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    create.mockReset();
    findOne.mockReset();
    create.mockResolvedValue({ _id: "65f000000000000000000002" });
    global.fetch = originalFetch;

    if (originalApiKey === undefined) {
      delete process.env.GROQ_API_KEY;
    } else {
      process.env.GROQ_API_KEY = originalApiKey;
    }
  });

  describe("prepareAnalysisInput", () => {
    test("trims and returns a valid original request", () => {
      expect(prepareAnalysisInput("  Build an online store  ")).toEqual({
        originalRequest: "Build an online store"
      });
    });

    test("rejects a non-string request", () => {
      expect(() => prepareAnalysisInput(null)).toThrow(
        "Original request must contain at least 10 characters"
      );
    });

    test("rejects a request shorter than 10 characters", () => {
      expect(() => prepareAnalysisInput("Too short")).toThrow(
        "Original request must contain at least 10 characters"
      );
    });

    test("rejects an empty request", () => {
      expect(() => prepareAnalysisInput("   ")).toThrow(
        "Original request must contain at least 10 characters"
      );
    });
  });

  describe("validateAnalysisResult", () => {
    test("returns a valid structured analysis", () => {
      expect(validateAnalysisResult(validAnalysis)).toEqual(validAnalysis);
    });

    test("rejects a missing requirement with fabricated evidence", () => {
      const invalidAnalysis = structuredClone(validAnalysis);
      invalidAnalysis.requirements[1].evidence = "The client requested shipping";

      expect(() => validateAnalysisResult(invalidAnalysis)).toThrow(
        "AI analysis returned an invalid response"
      );
    });

    test("rejects an ambiguity without its impact", () => {
      const invalidAnalysis = structuredClone(validAnalysis);
      delete invalidAnalysis.ambiguities[0].impact;

      expect(() => validateAnalysisResult(invalidAnalysis)).toThrow(
        "AI analysis returned an invalid response"
      );
    });

    test("rejects an invalid requirement status", () => {
      const invalidAnalysis = structuredClone(validAnalysis);
      invalidAnalysis.requirements[0].status = "probably";

      expect(() => validateAnalysisResult(invalidAnalysis)).toThrow(
        "AI analysis returned an invalid response"
      );
    });

    test("rejects an invalid clarification priority", () => {
      const invalidAnalysis = structuredClone(validAnalysis);
      invalidAnalysis.clarificationQuestions[0].priority = "urgent";

      expect(() => validateAnalysisResult(invalidAnalysis)).toThrow(
        "AI analysis returned an invalid response"
      );
    });

    test("rejects an empty requirement description", () => {
      const invalidAnalysis = structuredClone(validAnalysis);
      invalidAnalysis.requirements[0].text = "   ";

      expect(() => validateAnalysisResult(invalidAnalysis)).toThrow(
        "AI analysis returned an invalid response"
      );
    });

    test("rejects a response missing required fields", () => {
      const invalidAnalysis = { summary: "Incomplete analysis" };

      expect(() => validateAnalysisResult(invalidAnalysis)).toThrow(
        "AI analysis returned an invalid response"
      );
    });

    test("rejects a null response", () => {
      expect(() => validateAnalysisResult(null)).toThrow(
        "AI analysis returned an invalid response"
      );
    });
  });

  describe("analyzeBriefRequest", () => {
    test("sends the original request to Groq and returns validated analysis", async () => {
      const result = await analyzeBriefRequest("  Build an online store  ", ownerId);

      expect(result).toEqual({
        analysisId: "65f000000000000000000002",
        analysis: validAnalysis
      });

      const requestBody = JSON.parse(global.fetch.mock.calls[0][1].body);
      expect(requestBody.messages[1].content).toBe("Build an online store");
    });

    test("rejects invalid input without calling Groq", async () => {
      await expect(analyzeBriefRequest("short", ownerId)).rejects.toMatchObject({
        statusCode: 400
      });

      expect(global.fetch).not.toHaveBeenCalled();
    });

    test("rejects malformed JSON returned by Groq", async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({
          choices: [{ message: { content: "not valid JSON" } }]
        })
      });

      await expect(analyzeBriefRequest("Build an online store", ownerId))
        .rejects.toMatchObject({ statusCode: 502 });
    });

    test("rejects JSON that does not match the analysis schema", async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({
          choices: [{ message: { content: JSON.stringify({ summary: "Incomplete" }) } }]
        })
      });

      await expect(analyzeBriefRequest("Build an online store", ownerId))
        .rejects.toMatchObject({ statusCode: 502 });
    });

    test("passes Groq service errors to the caller", async () => {
      global.fetch.mockRejectedValue(new Error("Network unavailable"));

      await expect(analyzeBriefRequest("Build an online store", ownerId))
        .rejects.toMatchObject({ statusCode: 503 });
    });
  });

  describe("analysis review", () => {
    const analysisId = "65f000000000000000000002";

    test("retrieves an analysis belonging to the authenticated owner", async () => {
      const savedAnalysis = { _id: analysisId, owner: ownerId, status: "pending_review" };
      findOne.mockResolvedValue(savedAnalysis);

      await expect(getAnalysisById(analysisId, ownerId)).resolves.toBe(savedAnalysis);
      expect(findOne).toHaveBeenCalledWith({ _id: analysisId, owner: ownerId });
    });

    test("rejects an invalid analysis ID", async () => {
      await expect(getAnalysisById("invalid-id", ownerId))
        .rejects.toMatchObject({ statusCode: 400 });
      expect(findOne).not.toHaveBeenCalled();
    });

    test("returns not found for a missing or another user's analysis", async () => {
      findOne.mockResolvedValue(null);

      await expect(getAnalysisById(analysisId, ownerId))
        .rejects.toMatchObject({ statusCode: 404 });
    });

    test("rejects requests without a valid authenticated owner", async () => {
      await expect(getAnalysisById(analysisId, null))
        .rejects.toMatchObject({ statusCode: 401 });
      expect(findOne).not.toHaveBeenCalled();
    });

    test("approves a pending analysis and records approval metadata", async () => {
      const savedAnalysis = {
        _id: analysisId,
        owner: ownerId,
        status: "pending_review",
        save: jest.fn().mockResolvedValue(undefined)
      };
      findOne.mockResolvedValue(savedAnalysis);

      const result = await approveAnalysis(analysisId, ownerId);

      expect(result).toBe(savedAnalysis);
      expect(savedAnalysis.status).toBe("approved");
      expect(savedAnalysis.approvedBy).toBe(ownerId);
      expect(savedAnalysis.approvedAt).toBeInstanceOf(Date);
      expect(savedAnalysis.save).toHaveBeenCalledTimes(1);
    });

    test("prevents regeneration after an analysis is approved", async () => {
      findOne.mockResolvedValue({
        _id: analysisId,
        owner: ownerId,
        status: "approved"
      });

      await expect(
        analyzeBriefRequest("Build an online store", ownerId, analysisId)
      ).rejects.toMatchObject({ statusCode: 409 });

      expect(global.fetch).not.toHaveBeenCalled();
    });

    test("rejects approval when the analysis is already approved", async () => {
      findOne.mockResolvedValue({
        _id: analysisId,
        owner: ownerId,
        status: "approved",
        save: jest.fn()
      });

      await expect(approveAnalysis(analysisId, ownerId))
        .rejects.toMatchObject({ statusCode: 409 });
    });
  });

});
