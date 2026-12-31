import { afterEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { getHealth } from "../src/controllers/health.controller.js";

const originalReadyState = mongoose.connection.readyState;

const createResponse = () => ({
  statusCode: null,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

describe("Health controller", () => {
  afterEach(() => {
    mongoose.connection.readyState = originalReadyState;
    jest.restoreAllMocks();
  });

  test("returns 200 when the database is connected", () => {
    mongoose.connection.readyState = 1;
    const res = createResponse();

    getHealth({}, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe("BriefReady API and database are running");
    expect(res.body.timestamp).toBeDefined();
  });

  test("returns 503 when the database is not connected", () => {
    mongoose.connection.readyState = 0;
    const res = createResponse();

    getHealth({}, res);

    expect(res.statusCode).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe(
      "BriefReady API is running but the database is unavailable"
    );
    expect(res.body.timestamp).toBeDefined();
  });
});
