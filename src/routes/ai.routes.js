import { Router } from "express";
import {
  analyze,
  approve,
  getAnalysis
} from "../controllers/ai-analysis.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { aiAnalysisRequestSchema } from "../schemas/ai-analysis.schema.js";

const router = Router();

router.use(authenticate);
router.post("/analyze", validateBody(aiAnalysisRequestSchema), analyze);
router.get("/analyses/:analysisId", getAnalysis);
router.post("/analyses/:analysisId/approve", approve);

export default router;
