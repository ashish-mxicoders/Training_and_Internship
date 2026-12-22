import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/rbac.middleware.js";
import { validateBody, validateParams } from "../../middlewares/validate.middleware.js";
import * as deptController from "./department.controller.js";
import {
  createDepartmentSchema,
  departmentIdParamSchema,
  updateDepartmentSchema,
} from "./department.schema.js";

const router = Router();
router.use(authenticate); // Niche ke sab routes pe JWT zaroori hai

router.get("/", deptController.list); // Sab logged-in users dropdown ke liye dekh sakte hain
router.post("/", requireRole("ADMIN", "SUPERVISOR"), validateBody(createDepartmentSchema), deptController.create);
router.patch(
  "/:id",
  requireRole("ADMIN", "SUPERVISOR"),
  validateParams(departmentIdParamSchema),
  validateBody(updateDepartmentSchema),
  deptController.update
);
router.delete(
  "/:id",
  requireRole("ADMIN", "SUPERVISOR"),
  validateParams(departmentIdParamSchema),
  deptController.remove
);

export default router;