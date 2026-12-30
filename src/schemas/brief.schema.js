import { z } from "zod";

const stringList = z.array(z.string().trim().min(1).max(1000)).max(100);

export const createBriefSchema = z.object({
  title: z.string().trim().min(3).max(160),
  originalRequest: z.string().trim().min(10).max(20000),
  summary: z.string().trim().min(10).max(5000),
  scope: z.object({
    included: stringList.default([]),
    excluded: stringList.default([])
  }).default({}),
  deliverables: stringList.default([]),
  requirements: stringList.default([]),
  clarificationQuestions: stringList.default([]),
  constraints: stringList.default([]),
  timeline: z.string().trim().max(500).nullable().optional(),
  budget: z.string().trim().max(500).nullable().optional()
});

export const updateBriefSchema = createBriefSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one field must be provided" }
);
