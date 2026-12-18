import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/rbac.middleware.js";
import { validateBody, validateParams } from "../../middlewares/validate.middleware.js";
import * as userController from "./user.controller.js";
import { updateUserAdminSchema, userIdParamSchema } from "./user.schema.js";

const router = Router();
router.use(authenticate);

// Assignee dropdown ke liye sirf staff roles hi active agents ki list dekh sakte hain
router.get("/staff", requireRole("AGENT", "SUPERVISOR", "ADMIN"), userController.listStaff);

// Admin & Supervisor user management (Supervisor restricted to USER/AGENT inside service)
router.get("/", requireRole("ADMIN", "SUPERVISOR"), userController.listAll);
router.patch(
  "/:id",
  requireRole("ADMIN", "SUPERVISOR"),
  validateParams(userIdParamSchema),
  validateBody(updateUserAdminSchema),
  userController.updateByAdmin
);

export default router;