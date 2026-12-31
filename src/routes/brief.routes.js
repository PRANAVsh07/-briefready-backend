import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { createBriefSchema, updateBriefSchema } from "../schemas/brief.schema.js";
import {
  approve,
  create,
  getOne,
  list,
  remove,
  submitForReview,
  update
} from "../controllers/brief.controller.js";

const router = Router();

router.use(authenticate);
router.post("/", validateBody(createBriefSchema), create);
router.get("/", list);
router.get("/:id", getOne);
router.patch("/:id", validateBody(updateBriefSchema), update);
router.post("/:id/submit", submitForReview);
router.post("/:id/approve", approve);
router.delete("/:id", remove);

export default router;
