import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test
} from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";

const create = jest.fn();
const findOne = jest.fn();
const generateGroqAnalysis = jest.fn();
const generateGroqBrief = jest.fn();
const savedId = "65f000000000000000000002";

jest.unstable_mockModule("../src/models/ai-analysis.model.js", () => ({
  default: { create, findOne }
}));
jest.unstable_mockModule("../src/services/groq.service.js", () => ({
  generateGroqAnalysis,
  generateGroqBrief
}));

const { default: app } = await import("../src/app.js");

const originalSecret = process.env.JWT_SECRET;
const originalApiKey = process.env.GROQ_API_KEY;

const validAnalysis = {
  summary: "A portfolio website for showcasing the client's work.",
  requirements: [
    {
      text: "The website should showcase the client's work.",
      status: "confirmed",
      evidence: "showcase my work",
      reason: null,
      impact: null
    },
    {
      text: "The preferred visual style",
      status: "missing",
      evidence: null,
      reason: "The client has not described a preferred visual style.",
      impact: "The freelancer cannot confirm the intended look and feel."
    }
  ],
  ambiguities: [],
  deliverables: ["Portfolio website"],
  clarificationQuestions: [
    {
      question: "Do you have a preferred visual style or reference websites?",
      priority: "medium"
    }
  ]
};

describe("AI analysis API integration", () => {
  let token;

  beforeEach(() => {
    jest.clearAllMocks();
    findOne.mockReset();
    process.env.JWT_SECRET = "briefready-integration-test-secret";
    process.env.GROQ_API_KEY = "test-groq-key";
    token = jwt.sign(
      { sub: "65f000000000000000000001" },
      process.env.JWT_SECRET
    );
    generateGroqAnalysis.mockResolvedValue(JSON.stringify(validAnalysis));
    create.mockResolvedValue({ _id: savedId });
  });

  afterEach(() => {
    jest.restoreAllMocks();

    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;

    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
  });

  test("processes an authenticated request, validates Groq output and persists analysis", async () => {
    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({
        originalRequest: "Please build a portfolio website to showcase my work."
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Request analyzed successfully",
      data: { analysisId: savedId, analysis: validAnalysis }
    });
    expect(generateGroqAnalysis).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      owner: "65f000000000000000000001",
      originalRequest: "Please build a portfolio website to showcase my work.",
      ...validAnalysis
    });
  });

  test("returns a safe server error when Groq returns malformed analysis JSON", async () => {
    generateGroqAnalysis.mockResolvedValue("not valid JSON");

    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({
        originalRequest: "Please build a portfolio website to showcase my work."
      });

    expect(response.status).toBe(502);
    expect(response.body).toEqual({
      success: false,
      message: "Internal server error"
    });
    expect(create).not.toHaveBeenCalled();
  });

  test("returns a safe server error when Groq output fails schema validation", async () => {
    generateGroqAnalysis.mockResolvedValue(
      JSON.stringify({ summary: "Incomplete analysis" })
    );

    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({
        originalRequest: "Please build a portfolio website to showcase my work."
      });

    expect(response.status).toBe(502);
    expect(create).not.toHaveBeenCalled();
  });

  test("does not call Groq or persist when the request is unauthenticated", async () => {
    const response = await request(app)
      .post("/api/ai/analyze")
      .send({
        originalRequest: "Please build a portfolio website to showcase my work."
      });

    expect(response.status).toBe(401);
    expect(generateGroqAnalysis).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("does not persist when Groq is unavailable", async () => {
    generateGroqAnalysis.mockRejectedValue(
      Object.assign(new Error("Groq unavailable"), { statusCode: 503 })
    );

    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({
        originalRequest: "Please build a portfolio website to showcase my work."
      });

    expect(response.status).toBe(503);
    expect(create).not.toHaveBeenCalled();
  });

  test("retrieves an analysis owned by the authenticated user", async () => {
    const savedAnalysis = { _id: savedId, owner: "65f000000000000000000001", status: "pending_review" };
    findOne.mockResolvedValue(savedAnalysis);

    const response = await request(app)
      .get(`/api/ai/analyses/${savedId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.analysis).toEqual(savedAnalysis);
    expect(findOne).toHaveBeenCalledWith({
      _id: savedId,
      owner: "65f000000000000000000001"
    });
  });

  test("rejects retrieval with an invalid analysis ID", async () => {
    const response = await request(app)
      .get("/api/ai/analyses/not-an-id")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(findOne).not.toHaveBeenCalled();
  });

  test("does not reveal analyses owned by another user", async () => {
    findOne.mockResolvedValue(null);

    const response = await request(app)
      .get(`/api/ai/analyses/${savedId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);
  });

  test("approves a pending analysis and stores approval metadata", async () => {
    const savedAnalysis = {
      _id: savedId,
      owner: "65f000000000000000000001",
      status: "pending_review",
      save: jest.fn().mockResolvedValue(undefined)
    };
    findOne.mockResolvedValue(savedAnalysis);

    const response = await request(app)
      .post(`/api/ai/analyses/${savedId}/approve`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.analysis.status).toBe("approved");
    expect(savedAnalysis.approvedBy).toBe("65f000000000000000000001");
    expect(savedAnalysis.approvedAt).toBeInstanceOf(Date);
    expect(savedAnalysis.save).toHaveBeenCalledTimes(1);
  });

  test("rejects approval of an already approved analysis", async () => {
    findOne.mockResolvedValue({
      _id: savedId,
      owner: "65f000000000000000000001",
      status: "approved",
      save: jest.fn()
    });

    const response = await request(app)
      .post(`/api/ai/analyses/${savedId}/approve`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(409);
  });

  test("requires authentication to retrieve or approve an analysis", async () => {
    const getResponse = await request(app).get(`/api/ai/analyses/${savedId}`);
    const approveResponse = await request(app).post(`/api/ai/analyses/${savedId}/approve`);

    expect(getResponse.status).toBe(401);
    expect(approveResponse.status).toBe(401);
    expect(findOne).not.toHaveBeenCalled();
  });

});
