import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";

const createBrief = jest.fn();
const getBriefs = jest.fn();
const getBriefById = jest.fn();
const updateBrief = jest.fn();
const deleteBrief = jest.fn();
const submitBriefForReview = jest.fn();
const approveBrief = jest.fn();

jest.unstable_mockModule("../src/services/brief.service.js", () => ({
  createBrief,
  getBriefs,
  getBriefById,
  updateBrief,
  deleteBrief,
  submitBriefForReview,
  approveBrief
}));

const { default: app } = await import("../src/app.js");

describe("Brief routes", () => {
  const originalSecret = process.env.JWT_SECRET;
  const userId = "65f000000000000000000001";
  const briefId = "65f000000000000000000002";
  let token;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "brief-route-test-secret";
    token = jwt.sign({ sub: userId }, process.env.JWT_SECRET);
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  test("requires authentication for brief routes", async () => {
    const response = await request(app).get("/api/briefs");
    expect(response.status).toBe(401);
    expect(getBriefs).not.toHaveBeenCalled();
  });

  test("creates a brief for the authenticated user", async () => {
    const input = {
      title: "Website redesign",
      originalRequest: "We need a redesigned website for our business.",
      summary: "Redesign the company website with a responsive layout."
    };
    const brief = { _id: briefId, ...input, owner: userId };
    createBrief.mockResolvedValue(brief);

    const response = await request(app)
      .post("/api/briefs")
      .set("Authorization", `Bearer ${token}`)
      .send(input);

    expect(response.status).toBe(201);
    expect(response.body.data.brief).toMatchObject(input);
    expect(createBrief).toHaveBeenCalledWith(userId, expect.objectContaining(input));
  });

  test("lists briefs for the authenticated user", async () => {
    getBriefs.mockResolvedValue([{ _id: briefId, owner: userId }]);

    const response = await request(app)
      .get("/api/briefs")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.briefs).toHaveLength(1);
    expect(getBriefs).toHaveBeenCalledWith(userId);
  });

  test("retrieves a brief by ID for the authenticated user", async () => {
    getBriefById.mockResolvedValue({ _id: briefId, owner: userId });

    const response = await request(app)
      .get(`/api/briefs/${briefId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(getBriefById).toHaveBeenCalledWith(userId, briefId);
  });

  test("updates a brief for the authenticated user", async () => {
    updateBrief.mockResolvedValue({ _id: briefId, owner: userId, title: "New title" });

    const response = await request(app)
      .patch(`/api/briefs/${briefId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "New title" });

    expect(response.status).toBe(200);
    expect(updateBrief).toHaveBeenCalledWith(userId, briefId, { title: "New title" });
  });

  test("rejects attempts to edit source requirements or the original request", async () => {
    const response = await request(app)
      .patch(`/api/briefs/${briefId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ requirements: [], originalRequest: "A changed client request" });

    expect(response.status).toBe(400);
    expect(updateBrief).not.toHaveBeenCalled();
  });

  test("submits a draft brief for review", async () => {
    submitBriefForReview.mockResolvedValue({ _id: briefId, status: "under_review" });

    const response = await request(app)
      .post(`/api/briefs/${briefId}/submit`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(submitBriefForReview).toHaveBeenCalledWith(userId, briefId);
  });

  test("approves a brief under review", async () => {
    approveBrief.mockResolvedValue({ _id: briefId, status: "approved" });

    const response = await request(app)
      .post(`/api/briefs/${briefId}/approve`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(approveBrief).toHaveBeenCalledWith(userId, briefId);
  });

  test("deletes a brief for the authenticated user", async () => {
    deleteBrief.mockResolvedValue(undefined);

    const response = await request(app)
      .delete(`/api/briefs/${briefId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(deleteBrief).toHaveBeenCalledWith(userId, briefId);
  });
});
