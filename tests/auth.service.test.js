import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";

const mockFindOne = jest.fn();
const mockFindById = jest.fn();
const mockCreate = jest.fn();
const mockHash = jest.fn();
const mockCompare = jest.fn();

jest.unstable_mockModule("../src/models/user.model.js", () => ({
  default: {
    findOne: mockFindOne,
    findById: mockFindById,
    create: mockCreate
  }
}));

jest.unstable_mockModule("bcrypt", () => ({
  default: {
    hash: mockHash,
    compare: mockCompare
  }
}));

const { registerUser, loginUser, getCurrentUser } = await import("../src/services/auth.service.js");

describe("authentication service", () => {
  const originalSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "service-test-secret";
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  test("registers a user with a hashed password and returns a token", async () => {
    mockFindOne.mockResolvedValue(null);
    mockHash.mockResolvedValue("hashed-password");
    mockCreate.mockResolvedValue({
      _id: { toString: () => "user-123" },
      name: "Pranav",
      email: "pranav@example.com"
    });

    const result = await registerUser({
      name: "Pranav",
      email: "pranav@example.com",
      password: "StrongPass123"
    });

    expect(mockFindOne).toHaveBeenCalledWith({ email: "pranav@example.com" });
    expect(mockHash).toHaveBeenCalledWith("StrongPass123", 12);
    expect(mockCreate).toHaveBeenCalledWith({
      name: "Pranav",
      email: "pranav@example.com",
      password: "hashed-password"
    });
    expect(result.user).toEqual({
      id: "user-123",
      name: "Pranav",
      email: "pranav@example.com"
    });
    expect(result.token).toEqual(expect.any(String));
    expect(result.user).not.toHaveProperty("password");
  });

  test("rejects registration when the email already exists", async () => {
    mockFindOne.mockResolvedValue({ _id: "existing-user" });

    await expect(registerUser({
      name: "Pranav",
      email: "pranav@example.com",
      password: "StrongPass123"
    })).rejects.toMatchObject({ statusCode: 409 });

    expect(mockHash).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test("maps a duplicate-key race to a conflict error", async () => {
    mockFindOne.mockResolvedValue(null);
    mockHash.mockResolvedValue("hashed-password");
    mockCreate.mockRejectedValue({ code: 11000 });

    await expect(registerUser({
      name: "Pranav",
      email: "pranav@example.com",
      password: "StrongPass123"
    })).rejects.toMatchObject({ statusCode: 409 });
  });

  test("logs in with valid credentials", async () => {
    const user = {
      _id: { toString: () => "user-456" },
      name: "Pranav",
      email: "pranav@example.com",
      password: "hashed-password"
    };
    const query = { select: jest.fn().mockResolvedValue(user) };
    mockFindOne.mockReturnValue(query);
    mockCompare.mockResolvedValue(true);

    const result = await loginUser({
      email: "pranav@example.com",
      password: "StrongPass123"
    });

    expect(mockFindOne).toHaveBeenCalledWith({ email: "pranav@example.com" });
    expect(query.select).toHaveBeenCalledWith("+password");
    expect(mockCompare).toHaveBeenCalledWith("StrongPass123", "hashed-password");
    expect(result.user).toEqual({
      id: "user-456",
      name: "Pranav",
      email: "pranav@example.com"
    });
    expect(result.token).toEqual(expect.any(String));
  });

  test("rejects login when the email does not exist", async () => {
    const query = { select: jest.fn().mockResolvedValue(null) };
    mockFindOne.mockReturnValue(query);

    await expect(loginUser({
      email: "missing@example.com",
      password: "StrongPass123"
    })).rejects.toMatchObject({ statusCode: 401 });

    expect(mockCompare).not.toHaveBeenCalled();
  });

  test("rejects login when the password is incorrect", async () => {
    const query = {
      select: jest.fn().mockResolvedValue({
        _id: "user-789",
        name: "Pranav",
        email: "pranav@example.com",
        password: "hashed-password"
      })
    };
    mockFindOne.mockReturnValue(query);
    mockCompare.mockResolvedValue(false);

    await expect(loginUser({
      email: "pranav@example.com",
      password: "WrongPassword"
    })).rejects.toMatchObject({ statusCode: 401 });
  });

  test("returns the authenticated user's public profile", async () => {
    mockFindById.mockResolvedValue({
      _id: { toString: () => "user-123" },
      name: "Pranav",
      email: "pranav@example.com"
    });

    await expect(getCurrentUser("user-123")).resolves.toEqual({
      id: "user-123",
      name: "Pranav",
      email: "pranav@example.com"
    });
    expect(mockFindById).toHaveBeenCalledWith("user-123");
  });

  test("rejects when the authenticated user's account no longer exists", async () => {
    mockFindById.mockResolvedValue(null);

    await expect(getCurrentUser("deleted-user")).rejects.toMatchObject({
      statusCode: 401,
      message: "User account no longer exists"
    });
  });
});
