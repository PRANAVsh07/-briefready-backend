import { z } from "zod";

export const generatedBriefSchema = z.object({
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(10).max(5000)
});

export const validateGeneratedBrief = (data) => generatedBriefSchema.safeParse(data);
