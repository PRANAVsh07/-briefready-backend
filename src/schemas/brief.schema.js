import { z } from "zod";

const stringList = z.array(z.string().trim().min(1).max(1000)).max(100);

const requirementSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  status: z.enum(["confirmed", "unclear", "missing"]),
  evidence: z.string().trim().min(1).max(2000).nullable(),
  reason: z.string().trim().min(1).max(2000).nullable(),
  impact: z.string().trim().min(1).max(2000).nullable()
}).refine(
  (requirement) =>
    requirement.status !== "missing" || requirement.evidence === null,
  {
    message: "Missing requirements must have null evidence",
    path: ["evidence"]
  }
);

const clarificationQuestionSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  priority: z.enum(["high", "medium", "low"])
});

const scopeSchema = z.object({
  included: stringList,
  excluded: stringList
});

const createBriefShape = {
  title: z.string().trim().min(3).max(160),
  originalRequest: z.string().trim().min(10).max(20000),
  summary: z.string().trim().min(10).max(5000),
  scope: scopeSchema.default({ included: [], excluded: [] }),
  deliverables: stringList.default([]),
  requirements: z.array(requirementSchema).max(200).default([]),
  ambiguities: stringList.default([]),
  clarificationQuestions: z.array(clarificationQuestionSchema).max(100).default([]),
  constraints: stringList.default([]),
  timeline: z.string().trim().max(500).nullable().optional(),
  budget: z.string().trim().max(500).nullable().optional()
};

export const createBriefSchema = z.object(createBriefShape);

export const updateBriefSchema = z.object({
  title: createBriefShape.title.optional(),
  originalRequest: createBriefShape.originalRequest.optional(),
  summary: createBriefShape.summary.optional(),
  scope: z.object({
    included: stringList.optional(),
    excluded: stringList.optional()
  }).optional(),
  deliverables: stringList.optional(),
  requirements: createBriefShape.requirements.optional(),
  ambiguities: stringList.optional(),
  clarificationQuestions: createBriefShape.clarificationQuestions.optional(),
  constraints: stringList.optional(),
  timeline: createBriefShape.timeline,
  budget: createBriefShape.budget
}).refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one field must be provided" }
);
