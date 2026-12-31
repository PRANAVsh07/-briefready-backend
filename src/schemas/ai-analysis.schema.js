import { z } from "zod";

const nonEmptyText = z.string().trim().min(1).max(2000);

export const aiAnalysisRequestSchema = z.object({
  originalRequest: z.string().trim().min(10).max(10000).optional(),
  analysisId: z.string().regex(/^[a-f0-9]{24}$/i).optional()
}).refine(
  (value) => Boolean(value.analysisId) || Boolean(value.originalRequest),
  {
    message: "Original request is required when creating a new analysis",
    path: ["originalRequest"]
  }
);

export const requirementStatusSchema = z.enum([
  "confirmed",
  "unclear",
  "missing"
]);

export const questionPrioritySchema = z.enum([
  "high",
  "medium",
  "low"
]);

const requirementSchema = z.object({
  text: nonEmptyText,
  status: requirementStatusSchema,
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

const ambiguitySchema = z.object({
  text: nonEmptyText,
  evidence: z.string().trim().min(1).max(2000).nullable(),
  reason: nonEmptyText,
  impact: nonEmptyText
});

const clarificationQuestionSchema = z.object({
  question: nonEmptyText,
  priority: questionPrioritySchema
});

const textListSchema = z.array(nonEmptyText).max(100);

export const aiAnalysisSchema = z.object({
  summary: z.string().trim().min(1).max(5000),
  requirements: z.array(requirementSchema).max(200),
  ambiguities: z.array(ambiguitySchema).max(100),
  deliverables: textListSchema,
  clarificationQuestions: z.array(clarificationQuestionSchema).max(100)
});

export function validateAiAnalysis(data) {
  return aiAnalysisSchema.safeParse(data);
}
