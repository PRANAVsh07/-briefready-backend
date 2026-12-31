import { describe, expect, test } from "@jest/globals";
import mongoose from "mongoose";
import AIAnalysis from "../src/models/ai-analysis.model.js";

describe("AIAnalysis model", () => {
  const validAnalysis = () => ({
    owner: new mongoose.Types.ObjectId(),
    originalRequest: "Build a website for my small business",
    summary: "A simple business website.",
    requirements: [],
    ambiguities: [],
    deliverables: ["Business website"],
    clarificationQuestions: []
  });

  test("applies pending review status and accepts valid analysis data", () => {
    const analysis = new AIAnalysis(validAnalysis());

    expect(analysis.status).toBe("pending_review");
    expect(analysis.requirements).toEqual([]);
    expect(analysis.ambiguities).toEqual([]);
    expect(analysis.deliverables).toEqual(["Business website"]);
    expect(analysis.validateSync()).toBeUndefined();
  });

  test("rejects an analysis without an owner", () => {
    const data = validAnalysis();
    delete data.owner;

    const analysis = new AIAnalysis(data);

    expect(analysis.validateSync().errors.owner).toBeDefined();
  });

  test("rejects an unsupported analysis status", () => {
    const analysis = new AIAnalysis({
      ...validAnalysis(),
      status: "completed"
    });

    expect(analysis.validateSync().errors.status).toBeDefined();
  });

  test("rejects an unsupported requirement status", () => {
    const analysis = new AIAnalysis({
      ...validAnalysis(),
      requirements: [{
        text: "A requirement",
        status: "suggested"
      }]
    });

    expect(analysis.validateSync().errors["requirements.0.status"]).toBeDefined();
  });

  test("rejects an invalid clarification priority", () => {
    const analysis = new AIAnalysis({
      ...validAnalysis(),
      clarificationQuestions: [{
        question: "Which payment provider?",
        priority: "urgent"
      }]
    });

    expect(analysis.validateSync().errors["clarificationQuestions.0.priority"]).toBeDefined();
  });
});
