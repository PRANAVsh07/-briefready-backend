import { describe, expect, jest, test } from "@jest/globals";
import { validateBody } from "../src/middlewares/validate.middleware.js";
import { loginSchema } from "../src/schemas/auth.schema.js";

describe("validateBody", () => {
  test("stores parsed data and continues", () => {
    const req = { body: { email: "USER@example.com", password: "secret" } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    validateBody(loginSchema)(req, res, next);

    expect(req.validatedBody.email).toBe("user@example.com");
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  test("returns a structured 400 response for invalid data", () => {
    const req = { body: { email: "bad-email" } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    validateBody(loginSchema)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: false,
      message: "Validation failed",
      errors: expect.arrayContaining([
        expect.objectContaining({ field: "email" })
      ])
    }));
    expect(next).not.toHaveBeenCalled();
  });
});
