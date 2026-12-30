import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { createBriefSchema, updateBriefSchema } from "../schemas/brief.schema.js";
import { create, getOne, list, remove, update } from "../controllers/brief.controller.js";

const router = Router();

router.use(authenticate);
router.post("/", validateBody(createBriefSchema), create);
router.get("/", list);
router.get("/:id", getOne);
router.patch("/:id", validateBody(updateBriefSchema), update);
router.delete("/:id", remove);

export default router;
