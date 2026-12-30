import { z } from "zod";

const stringList = z.array(z.string().trim().min(1).max(1000)).max(100);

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
  requirements: stringList.default([]),
  clarificationQuestions: stringList.default([]),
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
  requirements: stringList.optional(),
  clarificationQuestions: stringList.optional(),
  constraints: stringList.optional(),
  timeline: createBriefShape.timeline,
  budget: createBriefShape.budget
}).refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one field must be provided" }
);
