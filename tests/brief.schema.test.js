import { describe, expect, test } from "@jest/globals";
import { createBriefSchema, updateBriefSchema } from "../src/schemas/brief.schema.js";

const validBrief = {
  title: "Website redesign",
  originalRequest: "We need a redesigned website for our business.",
  summary: "Redesign the company website with a responsive layout."
};

describe("brief schemas", () => {
  test("accepts a valid brief and supplies empty collection defaults", () => {
    const result = createBriefSchema.parse(validBrief);
    expect(result.scope).toEqual({ included: [], excluded: [] });
    expect(result.deliverables).toEqual([]);
    expect(result.requirements).toEqual([]);
  });

  test("rejects a brief with a short original request", () => {
    expect(createBriefSchema.safeParse({ ...validBrief, originalRequest: "Short" }).success).toBe(false);
  });

  test("rejects an empty update", () => {
    expect(updateBriefSchema.safeParse({}).success).toBe(false);
  });

  test("accepts a partial update", () => {
    expect(updateBriefSchema.parse({ title: "Updated title" })).toEqual({ title: "Updated title" });
  });
});
