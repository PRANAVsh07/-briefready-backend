import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";

const analyzeBriefRequest = jest.fn();

jest.unstable_mockModule("../src/services/ai-analysis.service.js", () => ({
  analyzeBriefRequest
}));

const { default: app } = await import("../src/app.js");

describe("AI analysis routes", () => {
  const originalSecret = process.env.JWT_SECRET;
  const userId = "65f000000000000000000001";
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

  test("returns the structured analysis", async () => {
    const analysis = {
      summary: "An online store for selling products.",
      requirements: [],
      ambiguities: [],
      deliverables: ["Online store"],
      clarificationQuestions: []
    };
    analyzeBriefRequest.mockResolvedValue(analysis);

    const response = await request(app)
      .post("/api/ai/analyze")
      .set("Authorization", `Bearer ${token}`)
      .send({ originalRequest: "  Build an online store for my business  " });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Request analyzed successfully",
      data: { analysis }
    });
    expect(analyzeBriefRequest).toHaveBeenCalledWith(
      "Build an online store for my business"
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
      message: "Groq integration is not configured yet"
    });
  });
});
