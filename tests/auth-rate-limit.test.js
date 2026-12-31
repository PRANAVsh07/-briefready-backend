import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { authRateLimit } from "../src/middlewares/auth-rate-limit.middleware.js";

const createResponse = () => ({
  headers: {},
  statusCode: null,
  body: null,
  set(name, value) {
    this.headers[name] = value;
    return this;
  },
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

describe("Authentication rate limit middleware", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("allows up to 10 attempts and rejects the next attempt", () => {
    const req = {
      ip: "auth-rate-limit-test-ip",
      socket: { remoteAddress: "auth-rate-limit-test-ip" }
    };

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const res = createResponse();
      const next = jest.fn();

      authRateLimit(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.statusCode).toBeNull();
    }

    const res = createResponse();
    const next = jest.fn();

    authRateLimit(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(429);
    expect(res.headers["Retry-After"]).toBeDefined();
    expect(res.body).toEqual({
      success: false,
      message: "Too many authentication attempts. Please try again later."
    });
  });

  test("allows attempts again after the 15-minute window expires", () => {
    jest.useFakeTimers();
    const req = {
      ip: "auth-rate-limit-expiry-test-ip",
      socket: { remoteAddress: "auth-rate-limit-expiry-test-ip" }
    };

    for (let attempt = 0; attempt < 10; attempt += 1) {
      authRateLimit(req, createResponse(), jest.fn());
    }

    jest.advanceTimersByTime(15 * 60 * 1000);

    const res = createResponse();
    const next = jest.fn();
    authRateLimit(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBeNull();
  });
});
