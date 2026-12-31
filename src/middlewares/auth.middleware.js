import jwt from "jsonwebtoken";
import { AppError } from "../utils/app-error.js";

export const authenticate = (req, res, next) => {
  const authorization = req.headers.authorization;
  const [scheme, token] = authorization?.split(" ") ?? [];

  if (scheme !== "Bearer" || !token) {
    return next(new AppError("Authentication required", 401));
  }

  if (!process.env.JWT_SECRET) {
    return next(new AppError("Authentication is not configured", 500));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    if (typeof payload !== "object" || !payload.sub) {
      throw new Error("Invalid token payload");
    }

    req.user = { id: payload.sub };
    next();
  } catch {
    next(new AppError("Invalid or expired token", 401));
  }
};
