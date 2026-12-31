import { describe, expect, test } from "@jest/globals";
import { aiAnalysisSchema } from "../src/schemas/ai-analysis.schema.js";

const validAnalysis = {
  summary: "An online store for purchasing products.",
  requirements: [
    {
      text: "Customers can purchase products.",
      status: "confirmed",
      evidence: "users can buy products",
      reason: null,
      impact: null
    },
    {
      text: "Shipping arrangements",
      status: "missing",
      evidence: null,
      reason: "The client did not describe delivery arrangements.",
      impact: "Delivery scope and costs cannot be estimated."
    }
  ],
  ambiguities: ["The admin panel functionality is not defined."],
  deliverables: ["E-commerce website", "Admin panel"],
  clarificationQuestions: [
    {
      question: "Which payment gateway should be used?",
      priority: "high"
    }
  ]
};

describe("AI analysis schema", () => {
  test("accepts a complete valid analysis", () => {
    expect(aiAnalysisSchema.safeParse(validAnalysis).success).toBe(true);
  });

  test("allows missing requirements when evidence is null and the gap is explained", () => {
    const result = aiAnalysisSchema.safeParse(validAnalysis);
    expect(result.success).toBe(true);
  });

  test("rejects evidence for a requirement marked as missing", () => {
    const invalid = structuredClone(validAnalysis);
    invalid.requirements[1].evidence = "The client said to use courier delivery";

    expect(aiAnalysisSchema.safeParse(invalid).success).toBe(false);
  });

  test("rejects an unsupported requirement status", () => {
    const invalid = structuredClone(validAnalysis);
    invalid.requirements[0].status = "likely";

    expect(aiAnalysisSchema.safeParse(invalid).success).toBe(false);
  });

  test("rejects empty requirement text", () => {
    const invalid = structuredClone(validAnalysis);
    invalid.requirements[0].text = "   ";

    expect(aiAnalysisSchema.safeParse(invalid).success).toBe(false);
  });

  test("rejects an unsupported clarification priority", () => {
    const invalid = structuredClone(validAnalysis);
    invalid.clarificationQuestions[0].priority = "urgent";

    expect(aiAnalysisSchema.safeParse(invalid).success).toBe(false);
  });

  test("rejects an empty clarification question", () => {
    const invalid = structuredClone(validAnalysis);
    invalid.clarificationQuestions[0].question = "";

    expect(aiAnalysisSchema.safeParse(invalid).success).toBe(false);
  });
});
