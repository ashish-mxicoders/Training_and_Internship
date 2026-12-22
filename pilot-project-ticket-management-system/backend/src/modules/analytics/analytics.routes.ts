import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/rbac.middleware.js";
import * as analyticsController from "./analytics.controller.js";

const router = Router();
router.use(authenticate);

// Sirf Supervisor aur Admin analytics dekh sakte hain
router.get("/overview", requireRole("SUPERVISOR", "ADMIN"), analyticsController.overview);

export default router;