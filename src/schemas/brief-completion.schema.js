import { z } from "zod";

const completionItemUpdateSchema = z.object({
  itemId: z.string().regex(/^[a-f0-9]{24}$/i),
  answer: z.string().trim().max(5000).nullable().optional(),
  answerStatus: z.enum(["answered", "unresolved"]).optional()
}).refine(
  (item) => item.answer !== undefined || item.answerStatus !== undefined,
  { message: "An answer or answer status must be provided" }
).refine(
  (item) =>
    !(item.answerStatus === "answered" && !item.answer?.trim()) &&
    !(item.answerStatus === "unresolved" && item.answer?.trim()),
  { message: "Answer and answer status must be consistent" }
);

export const updateBriefCompletionSchema = z.object({
  items: z.array(completionItemUpdateSchema).max(200).optional(),
  status: z.enum(["in_progress", "completed"]).optional()
}).refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one field must be provided" }
);
