import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";

const analyzeBriefRequest = jest.fn();
const getAnalysisById = jest.fn();
const approveAnalysis = jest.fn();

jest.unstable_mockModule("../src/services/ai-analysis.service.js", () => ({
  analyzeBriefRequest,
  getAnalysisById,
  approveAnalysis
}));

const { default: app } = await import("../src/app.js");

describe("AI analysis routes", () => {
  const originalSecret = process.env.JWT_SECRET;
  const userId = "65f000000000000000000001";
  const analysisId = "65f000000000000000000002";
  let token;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "ai-route-test-secret";
    token = jwt.sign({ sub: userId }, process.env.JWT_SECRET);
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  test("requires authentication", async () => {
    const response = await request(app)
      .post("/api/ai/analyze")
      .send({ originalRequest: "Build an online store for my business" });

    expect(response.status).toBe(401);
    expect(analyzeBriefRequest).not.toHaveBeenCalled();
  });

  test("validates the original request before calling the service", async () => {
    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({ originalRequest: "short" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Validation failed");
    expect(analyzeBriefRequest).not.toHaveBeenCalled();
  });

  test("requires the original request when creating a new analysis", async () => {
    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(analyzeBriefRequest).not.toHaveBeenCalled();
  });

  test("rejects an invalid analysis ID", async () => {
    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({
        originalRequest: "Build an online store for my business",
        analysisId: "invalid"
      });

    expect(response.status).toBe(400);
    expect(analyzeBriefRequest).not.toHaveBeenCalled();
  });

  test("creates and returns a persisted analysis", async () => {
    const analysis = {
      summary: "An online store for selling products.",
      requirements: [],
      ambiguities: [],
      deliverables: ["Online store"],
      clarificationQuestions: []
    };
    analyzeBriefRequest.mockResolvedValue({ analysisId, analysis });

    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({ originalRequest: "  Build an online store for my business  " });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Request analyzed successfully",
      data: { analysisId, analysis }
    });
    expect(analyzeBriefRequest).toHaveBeenCalledWith(
      "Build an online store for my business",
      userId,
      undefined
    );
  });

  test("regenerates an analysis using its saved original request", async () => {
    const analysis = {
      summary: "Updated store analysis.",
      requirements: [],
      ambiguities: [],
      deliverables: ["Online store"],
      clarificationQuestions: []
    };
    analyzeBriefRequest.mockResolvedValue({ analysisId, analysis });

    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({ analysisId });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Analysis regenerated successfully");
    expect(response.body.data).toEqual({ analysisId, analysis });
    expect(analyzeBriefRequest).toHaveBeenCalledWith(
      undefined,
      userId,
      analysisId
    );
  });

  test("forwards analysis service errors to the error handler", async () => {
    analyzeBriefRequest.mockRejectedValue(
      Object.assign(new Error("Groq integration is not configured yet"), {
        statusCode: 503
      })
    );

    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({ originalRequest: "Build an online store for my business" });

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      message: "Internal server error"
    });
  });

  test("retrieves a saved analysis", async () => {
    const analysis = { _id: analysisId, status: "pending_review" };
    getAnalysisById.mockResolvedValue(analysis);

    const response = await request(app)
      .get(`/api/ai/analyses/${analysisId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.analysis).toEqual(analysis);
    expect(getAnalysisById).toHaveBeenCalledWith(analysisId, userId);
  });

  test("approves a saved analysis", async () => {
    const analysis = { _id: analysisId, status: "approved" };
    approveAnalysis.mockResolvedValue(analysis);

    const response = await request(app)
      .post(`/api/ai/analyses/${analysisId}/approve`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.analysis).toEqual(analysis);
    expect(approveAnalysis).toHaveBeenCalledWith(analysisId, userId);
  });
});
