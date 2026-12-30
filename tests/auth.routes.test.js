import { jest } from "@jest/globals";
import request from "supertest";

const registerUser = jest.fn();
const loginUser = jest.fn();

jest.unstable_mockModule("../src/services/auth.service.js", () => ({
  registerUser,
  loginUser
}));

const { default: app } = await import("../src/app.js");

describe("Authentication routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /api/auth/register", () => {
    test("creates an account and returns user data with a token", async () => {
      const result = {
        user: {
          id: "65f000000000000000000001",
          name: "Pranav",
          email: "pranav@example.com"
        },
        token: "signed-access-token"
      };
      registerUser.mockResolvedValue(result);

      const response = await request(app)
        .post("/api/auth/register")
        .send({
          name: "Pranav",
          email: "PRANAV@example.com",
          password: "StrongPass123"
        });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        success: true,
        message: "Account created successfully",
        data: result
      });
      expect(registerUser).toHaveBeenCalledWith({
        name: "Pranav",
        email: "pranav@example.com",
        password: "StrongPass123"
      });
    });

    test("rejects an invalid registration body", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({
          name: "P",
          email: "not-an-email",
          password: "short"
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Validation failed");
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: "name" }),
          expect.objectContaining({ field: "email" }),
          expect.objectContaining({ field: "password" })
        ])
      );
      expect(registerUser).not.toHaveBeenCalled();
    });

    test("forwards registration service errors to the error handler", async () => {
      registerUser.mockRejectedValue(
        Object.assign(new Error("An account with this email already exists"), {
          statusCode: 409
        })
      );

      const response = await request(app)
        .post("/api/auth/register")
        .send({
          name: "Pranav",
          email: "pranav@example.com",
          password: "StrongPass123"
        });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        success: false,
        message: "An account with this email already exists"
      });
    });
  });

  describe("POST /api/auth/login", () => {
    test("authenticates a user and returns user data with a token", async () => {
      const result = {
        user: {
          id: "65f000000000000000000001",
          name: "Pranav",
          email: "pranav@example.com"
        },
        token: "signed-access-token"
      };
      loginUser.mockResolvedValue(result);

      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "PRANAV@example.com",
          password: "StrongPass123"
        });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: "Login successful",
        data: result
      });
      expect(loginUser).toHaveBeenCalledWith({
        email: "pranav@example.com",
        password: "StrongPass123"
      });
    });

    test("rejects an invalid login body", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "invalid",
          password: ""
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(loginUser).not.toHaveBeenCalled();
    });

    test("returns the service authentication error", async () => {
      loginUser.mockRejectedValue(
        Object.assign(new Error("Invalid email or password"), {
          statusCode: 401
        })
      );

      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "pranav@example.com",
          password: "WrongPassword123"
        });

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        success: false,
        message: "Invalid email or password"
      });
    });
  });
});
