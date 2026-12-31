import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { AppError } from "../utils/app-error.js";

const SALT_ROUNDS = 12;

const createAccessToken = (userId) => {
  const { JWT_SECRET, JWT_EXPIRES_IN = "7d" } = process.env;

  if (!JWT_SECRET) {
    throw new AppError("Authentication is not configured", 500);
  }

  return jwt.sign({ sub: userId.toString() }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN
  });
};

const toPublicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email
});

export const registerUser = async ({ name, email, password }) => {
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new AppError("An account with this email already exists", 409);
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  let user;
  try {
    user = await User.create({ name, email, password: hashedPassword });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("An account with this email already exists", 409);
    }
    throw error;
  }

  return {
    user: toPublicUser(user),
    token: createAccessToken(user._id)
  };
};

export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");

  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AppError("Invalid email or password", 401);
  }

  return {
    user: toPublicUser(user),
    token: createAccessToken(user._id)
  };
};

export const getCurrentUser = async (userId) => {
  const user = await User.findById(userId);

  if (!user) {
    throw new AppError("User account no longer exists", 401);
  }

  return toPublicUser(user);
};
