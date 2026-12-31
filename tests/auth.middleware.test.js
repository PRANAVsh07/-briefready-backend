import { afterEach, describe, expect, jest, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import { authenticate } from "../src/middlewares/auth.middleware.js";

describe("authenticate middleware", () => {
  const originalSecret = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    jest.restoreAllMocks();
  });

  const responseHarness = () => {
    const req = { headers: {} };
    const res = {};
    const next = jest.fn();
    return { req, res, next };
  };

  test("rejects a missing bearer token", () => {
    const { req, res, next } = responseHarness();

    authenticate(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      message: "Authentication required"
    }));
  });

  test("rejects when JWT secret is not configured", () => {
    delete process.env.JWT_SECRET;
    const { req, res, next } = responseHarness();
    req.headers.authorization = "Bearer sometoken";

    authenticate(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });

  test("attaches user ID for a valid token", () => {
    process.env.JWT_SECRET = "test-secret";
    const token = jwt.sign({ sub: "user-123" }, process.env.JWT_SECRET);
    const { req, res, next } = responseHarness();
    req.headers.authorization = `Bearer ${token}`;

    authenticate(req, res, next);

    expect(req.user).toEqual({ id: "user-123" });
    expect(next).toHaveBeenCalledWith();
  });

  test("rejects an invalid token", () => {
    process.env.JWT_SECRET = "test-secret";
    const { req, res, next } = responseHarness();
    req.headers.authorization = "Bearer invalid-token";

    authenticate(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      message: "Invalid or expired token"
    }));
  });
});
