import { z } from "zod";

const completionItemUpdateSchema = z.object({
  itemId: z.string().regex(/^[a-f0-9]{24}$/i),
  answer: z.string().trim().max(5000).nullable().optional(),
  answerStatus: z.enum(["answered", "unresolved"]).optional()
}).refine(
  (item) => item.answer !== undefined || item.answerStatus !== undefined,
  { message: "An answer or answer status must be provided" }
);

export const updateBriefCompletionSchema = z.object({
  items: z.array(completionItemUpdateSchema).max(200).optional(),
  status: z.enum(["in_progress", "completed"]).optional()
}).refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one field must be provided" }
);
