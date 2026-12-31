import {
  getCurrentUser,
  loginUser,
  registerUser
} from "../services/auth.service.js";

export const register = async (req, res, next) => {
  try {
    const result = await registerUser(req.validatedBody);
    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const result = await loginUser(req.validatedBody);
    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await getCurrentUser(req.user.id);
    res.status(200).json({
      success: true,
      message: "Profile retrieved successfully",
      data: { user }
    });
  } catch (error) {
    next(error);
  }
};
