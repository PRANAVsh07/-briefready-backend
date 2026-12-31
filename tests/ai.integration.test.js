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
import app from "../src/app.js";

const originalFetch = global.fetch;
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

const groqResponse = (content) => ({
  ok: true,
  status: 200,
  json: jest.fn().mockResolvedValue({
    choices: [{ message: { content } }]
  })
});

describe("AI analysis API integration", () => {
  let token;

  beforeEach(() => {
    process.env.JWT_SECRET = "briefready-integration-test-secret";
    process.env.GROQ_API_KEY = "test-groq-key";
    token = jwt.sign(
      { sub: "65f000000000000000000001" },
      process.env.JWT_SECRET
    );
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = originalFetch;

    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;

    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
  });

  test("processes an authenticated request through Groq and returns validated analysis", async () => {
    global.fetch.mockResolvedValue(
      groqResponse(JSON.stringify(validAnalysis))
    );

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
      data: { analysis: validAnalysis }
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test("returns a safe server error when Groq returns malformed analysis JSON", async () => {
    global.fetch.mockResolvedValue(groqResponse("not valid JSON"));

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
  });

  test("returns a safe server error when Groq output fails schema validation", async () => {
    global.fetch.mockResolvedValue(
      groqResponse(JSON.stringify({ summary: "Incomplete analysis" }))
    );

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
  });

  test("does not call Groq when the request is unauthenticated", async () => {
    const response = await request(app)
      .post("/api/ai/analyze")
      .send({
        originalRequest: "Please build a portfolio website to showcase my work."
      });

    expect(response.status).toBe(401);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
