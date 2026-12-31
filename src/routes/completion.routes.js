import { Router } from "express";
import {
  getOne,
  start,
  update
} from "../controllers/brief-completion.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { updateBriefCompletionSchema } from "../schemas/brief-completion.schema.js";

const router = Router();

router.use(authenticate);
router.post("/:analysisId", start);
router.get("/:analysisId", getOne);
router.patch("/:analysisId", validateBody(updateBriefCompletionSchema), update);

export default router;
