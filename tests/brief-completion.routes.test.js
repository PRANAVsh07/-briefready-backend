import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";

const startBriefCompletion = jest.fn();
const getBriefCompletion = jest.fn();
const updateBriefCompletion = jest.fn();
const generateFinalBrief = jest.fn();

jest.unstable_mockModule("../src/services/brief-generation.service.js", () => ({ generateFinalBrief }));

jest.unstable_mockModule("../src/services/brief-completion.service.js", () => ({
  startBriefCompletion,
  getBriefCompletion,
  updateBriefCompletion
}));

const { default: app } = await import("../src/app.js");

describe("Brief completion routes", () => {
  const originalSecret = process.env.JWT_SECRET;
  const userId = "65f000000000000000000001";
  const analysisId = "65f000000000000000000002";
  const itemId = "65f000000000000000000003";
  let token;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "completion-route-test-secret";
    token = jwt.sign({ sub: userId }, process.env.JWT_SECRET);
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  test("generates a final brief from completed answers", async () => {
    const brief = { _id: "brief-id", title: "Portfolio" };
    generateFinalBrief.mockResolvedValue(brief);

    const response = await request(app)
      .post(`/api/completions/${analysisId}/generate-brief`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(201);
    expect(response.body.data.brief).toEqual(brief);
    expect(generateFinalBrief).toHaveBeenCalledWith(analysisId, userId);
  });

  test("requires authentication", async () => {
    const response = await request(app).get(`/api/completions/${analysisId}`);
    expect(response.status).toBe(401);
    expect(getBriefCompletion).not.toHaveBeenCalled();
  });

  test("starts completion for the authenticated user", async () => {
    const completion = { analysis: analysisId, owner: userId, items: [] };
    startBriefCompletion.mockResolvedValue(completion);

    const response = await request(app)
      .post(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(201);
    expect(response.body.data.completion).toEqual(completion);
    expect(startBriefCompletion).toHaveBeenCalledWith(analysisId, userId);
  });

  test("retrieves the user's completion", async () => {
    const completion = { analysis: analysisId, owner: userId, items: [] };
    getBriefCompletion.mockResolvedValue(completion);

    const response = await request(app)
      .get(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.completion).toEqual(completion);
    expect(getBriefCompletion).toHaveBeenCalledWith(analysisId, userId);
  });

  test("saves completion answers", async () => {
    const updates = { items: [{ itemId, answer: "Razorpay" }] };
    updateBriefCompletion.mockResolvedValue({ analysis: analysisId, items: [] });

    const response = await request(app)
      .patch(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`)
      .send(updates);

    expect(response.status).toBe(200);
    expect(updateBriefCompletion).toHaveBeenCalledWith(analysisId, userId, updates);
  });

  test("rejects an invalid item ID before calling the service", async () => {
    const response = await request(app)
      .patch(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ items: [{ itemId: "invalid", answer: "Razorpay" }] });

    expect(response.status).toBe(400);
    expect(updateBriefCompletion).not.toHaveBeenCalled();
  });

  test("rejects an invalid completion status", async () => {
    const response = await request(app)
      .patch(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "approved" });

    expect(response.status).toBe(400);
    expect(updateBriefCompletion).not.toHaveBeenCalled();
  });

  test("rejects an answered item without an answer", async () => {
    const response = await request(app)
      .patch(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ items: [{ itemId, answerStatus: "answered" }] });

    expect(response.status).toBe(400);
    expect(updateBriefCompletion).not.toHaveBeenCalled();
  });

  test("rejects an unresolved item with an answer", async () => {
    const response = await request(app)
      .patch(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ items: [{ itemId, answer: "Razorpay", answerStatus: "unresolved" }] });

    expect(response.status).toBe(400);
    expect(updateBriefCompletion).not.toHaveBeenCalled();
  });

  test("rejects an empty update", async () => {
    const response = await request(app)
      .patch(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(response.status).toBe(400);
    expect(updateBriefCompletion).not.toHaveBeenCalled();
  });

  test("forwards service errors to the error handler", async () => {
    getBriefCompletion.mockRejectedValue(
      Object.assign(new Error("Brief completion not found"), { statusCode: 404 })
    );

    const response = await request(app)
      .get(`/api/completions/${analysisId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);
  });
});
