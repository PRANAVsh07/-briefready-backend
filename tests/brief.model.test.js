import { describe, expect, test } from "@jest/globals";
import mongoose from "mongoose";
import Brief from "../src/models/brief.model.js";

describe("Brief model", () => {
  const validBrief = () => ({
    owner: new mongoose.Types.ObjectId(),
    title: "Website redesign",
    originalRequest: "We need a redesigned website for our business.",
    summary: "Redesign the company website with a responsive layout."
  });

  test("applies defaults and accepts structured brief data", () => {
    const brief = new Brief({
      ...validBrief(),
      requirements: [{
        text: "Website must support online payments",
        status: "confirmed",
        evidence: "I need online payment integration",
        reason: null,
        impact: null
      }],
      ambiguities: ["The phrase modern design is unclear."],
      clarificationQuestions: [{
        question: "Which payment gateway should be integrated?",
        priority: "high"
      }]
    });

    expect(brief.scope.toObject()).toEqual({ included: [], excluded: [] });
    expect(brief.deliverables).toEqual([]);
    expect(brief.status).toBe("draft");
    expect(brief.requirements[0].status).toBe("confirmed");
    expect(brief.clarificationQuestions[0].priority).toBe("high");
    expect(brief.ambiguities).toHaveLength(1);
    expect(brief.validateSync()).toBeUndefined();
  });

  test("rejects an unsupported requirement status", () => {
    const brief = new Brief({
      ...validBrief(),
      requirements: [{
        text: "A requirement",
        status: "suggested",
        evidence: null,
        reason: null,
        impact: null
      }]
    });

    expect(brief.validateSync().errors["requirements.0.status"]).toBeDefined();
  });

  test("rejects an unsupported clarification priority", () => {
    const brief = new Brief({
      ...validBrief(),
      clarificationQuestions: [{
        question: "Which gateway?",
        priority: "urgent"
      }]
    });

    expect(brief.validateSync().errors["clarificationQuestions.0.priority"]).toBeDefined();
  });
});
