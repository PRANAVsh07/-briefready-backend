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
  ambiguities: [
    {
      text: "Admin panel functionality",
      evidence: "admin panel",
      reason: "The client mentioned an admin panel but did not describe its functionality.",
      impact: "The required features and development effort cannot be estimated."
    }
  ],
  deliverables: ["E-commerce website", "Admin panel"],
  clarificationQuestions: [
    {
      question: "Which payment gateway should be used?",
      priority: "high"
    }
  ]
};

describe("AI analysis schema", () => {
  test("accepts a complete valid analysis with structured ambiguities", () => {
    expect(aiAnalysisSchema.safeParse(validAnalysis).success).toBe(true);
  });

  test("allows ambiguity evidence to be null when no direct wording exists", () => {
    const analysis = structuredClone(validAnalysis);
    analysis.ambiguities[0].evidence = null;

    expect(aiAnalysisSchema.safeParse(analysis).success).toBe(true);
  });

  test("rejects an ambiguity missing its impact", () => {
    const invalid = structuredClone(validAnalysis);
    delete invalid.ambiguities[0].impact;

    expect(aiAnalysisSchema.safeParse(invalid).success).toBe(false);
  });

  test("rejects an empty ambiguity reason", () => {
    const invalid = structuredClone(validAnalysis);
    invalid.ambiguities[0].reason = "   ";

    expect(aiAnalysisSchema.safeParse(invalid).success).toBe(false);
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
