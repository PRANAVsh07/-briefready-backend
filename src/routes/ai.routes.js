import { Router } from "express";
import { analyze } from "../controllers/ai-analysis.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { aiAnalysisRequestSchema } from "../schemas/ai-analysis.schema.js";

const router = Router();

router.use(authenticate);
router.post("/analyze", validateBody(aiAnalysisRequestSchema), analyze);

export default router;
