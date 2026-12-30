import { describe, expect, test } from "@jest/globals";
import { loginSchema, registerSchema } from "../src/schemas/auth.schema.js";

describe("registerSchema", () => {
  test("accepts valid input and normalizes email", () => {
    const result = registerSchema.safeParse({
      name: "Pranav",
      email: "  PRANAV@example.com ",
      password: "StrongPass123"
    });

    expect(result.success).toBe(true);
    expect(result.data.email).toBe("pranav@example.com");
  });

  test.each([
    [{ name: "P", email: "valid@example.com", password: "StrongPass123" }],
    [{ name: "Pranav", email: "not-an-email", password: "StrongPass123" }],
    [{ name: "Pranav", email: "valid@example.com", password: "short" }],
    [{ name: "Pranav", email: "valid@example.com", password: "x".repeat(73) }]
  ])("rejects invalid registration input", (input) => {
    expect(registerSchema.safeParse(input).success).toBe(false);
  });
});

describe("loginSchema", () => {
  test("accepts valid input and normalizes email", () => {
    const result = loginSchema.safeParse({
      email: " USER@example.com ",
      password: "any-password"
    });

    expect(result.success).toBe(true);
    expect(result.data.email).toBe("user@example.com");
  });

  test("rejects missing password and malformed email", () => {
    expect(loginSchema.safeParse({ email: "user@example.com" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "invalid", password: "secret" }).success).toBe(false);
  });
});
