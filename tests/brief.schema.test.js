import { describe, expect, test } from "@jest/globals";
import { createBriefSchema, updateBriefSchema } from "../src/schemas/brief.schema.js";

const validBrief = {
  title: "Website redesign",
  originalRequest: "We need a redesigned website for our business.",
  summary: "Redesign the company website with a responsive layout."
};

const validRequirement = {
  text: "Website must support online payments",
  status: "confirmed",
  evidence: "I need online payment integration",
  reason: null,
  impact: null
};

const validQuestion = {
  question: "Which payment gateway should be integrated?",
  priority: "high"
};

describe("brief schemas", () => {
  test("accepts a valid brief and supplies empty collection defaults", () => {
    const result = createBriefSchema.parse(validBrief);
    expect(result.scope).toEqual({ included: [], excluded: [] });
    expect(result.deliverables).toEqual([]);
    expect(result.requirements).toEqual([]);
    expect(result.ambiguities).toEqual([]);
    expect(result.clarificationQuestions).toEqual([]);
  });

  test("accepts structured requirements, ambiguities, and clarification questions", () => {
    const result = createBriefSchema.parse({
      ...validBrief,
      requirements: [validRequirement],
      ambiguities: ["The phrase 'modern design' is unclear."],
      clarificationQuestions: [validQuestion]
    });

    expect(result.requirements).toEqual([validRequirement]);
    expect(result.ambiguities).toHaveLength(1);
    expect(result.clarificationQuestions).toEqual([validQuestion]);
  });

  test("rejects a brief with a short original request", () => {
    expect(createBriefSchema.safeParse({ ...validBrief, originalRequest: "Short" }).success).toBe(false);
  });

  test("rejects an unsupported requirement status", () => {
    expect(createBriefSchema.safeParse({
      ...validBrief,
      requirements: [{ ...validRequirement, status: "suggested" }]
    }).success).toBe(false);
  });

  test("requires missing requirements to have null evidence", () => {
    expect(createBriefSchema.safeParse({
      ...validBrief,
      requirements: [{ ...validRequirement, status: "missing" }]
    }).success).toBe(false);
  });

  test("rejects empty requirement text", () => {
    expect(createBriefSchema.safeParse({
      ...validBrief,
      requirements: [{ ...validRequirement, text: " " }]
    }).success).toBe(false);
  });

  test("rejects an unsupported clarification priority", () => {
    expect(createBriefSchema.safeParse({
      ...validBrief,
      clarificationQuestions: [{ ...validQuestion, priority: "urgent" }]
    }).success).toBe(false);
  });

  test("rejects empty clarification questions", () => {
    expect(createBriefSchema.safeParse({
      ...validBrief,
      clarificationQuestions: [{ ...validQuestion, question: " " }]
    }).success).toBe(false);
  });

  test("rejects an empty update", () => {
    expect(updateBriefSchema.safeParse({}).success).toBe(false);
  });

  test("accepts a partial update", () => {
    expect(updateBriefSchema.parse({ title: "Updated title" })).toEqual({ title: "Updated title" });
  });

  test("accepts editable final-brief fields in a partial update", () => {
    expect(updateBriefSchema.parse({
      title: "Updated title",
      clarificationQuestions: [validQuestion],
      ambiguities: ["The timeline is unclear."]
    })).toEqual({
      title: "Updated title",
      clarificationQuestions: [validQuestion],
      ambiguities: ["The timeline is unclear."]
    });
  });

  test.each(["originalRequest", "requirements", "completionAnswers"])(
    "rejects attempts to edit protected source field %s",
    (field) => {
      expect(updateBriefSchema.safeParse({ [field]: field === "originalRequest" ? "Updated original client request" : [] }).success).toBe(false);
    }
  );
});
