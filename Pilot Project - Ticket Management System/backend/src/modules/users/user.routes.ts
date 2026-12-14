import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/rbac.middleware.js";
import * as userController from "./user.controller.js";

const router = Router();
router.use(authenticate);

// Assignee dropdown ke liye sirf staff roles hi active agents ki list dekh sakte hain
router.get("/staff", requireRole("AGENT", "SUPERVISOR", "ADMIN"), userController.listStaff);

export default router;