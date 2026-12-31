import express from "express";
import helmet from "helmet";
import cors from "cors";
import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import briefRoutes from "./routes/brief.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import completionRoutes from "./routes/completion.routes.js";
import { notFound } from "./middlewares/not-found.middleware.js";
import { errorHandler } from "./middlewares/error-handler.middleware.js";

const app = express();

const getAllowedOrigins = () => {
  const configuredOrigins = process.env.CORS_ORIGINS
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (configuredOrigins?.length) return configuredOrigins;

  if (process.env.NODE_ENV === "production") return [];

  return ["http://localhost:3000", "http://localhost:5173"];
};

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Requests without an Origin header are server-to-server or local tools.
      if (!origin) return callback(null, true);

      return callback(null, getAllowedOrigins().includes(origin));
    }
  })
);
app.use(express.json({ limit: "1mb" }));

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/briefs", briefRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/completions", completionRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
