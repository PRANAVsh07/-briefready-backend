import { describe, expect, test } from "@jest/globals";
import {
  prepareAnalysisInput,
  validateAnalysisResult
} from "../src/services/ai-analysis.service.js";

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
  ambiguities: ["The admin panel functionality is not defined."],
  deliverables: ["E-commerce website"],
  clarificationQuestions: [
    {
      question: "How should products be delivered?",
      priority: "high"
    }
  ]
};

describe("AI analysis service", () => {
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
});
