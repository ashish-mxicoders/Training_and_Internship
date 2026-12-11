import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/rbac.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import * as commentController from "../comments/comment.controller.js";
import { createCommentSchema } from "../comments/comment.schema.js";
import * as ticketController from "./ticket.controller.js";
import { createTicketSchema, updateTicketSchema } from "./ticket.schema.js";

const router = Router();
router.use(authenticate); // Niche ke saare ticket routes par login zaroori hai

router.get("/", ticketController.list);
router.post("/", validateBody(createTicketSchema), ticketController.create);
router.get("/:id", ticketController.getById);
router.patch(
  "/:id",
  requireRole("AGENT", "SUPERVISOR", "ADMIN"),
  validateBody(updateTicketSchema),
  ticketController.update
);

// Ticket comments endpoint (POST /api/tickets/:id/comments)
router.post("/:id/comments", validateBody(createCommentSchema), commentController.create);

export default router;
