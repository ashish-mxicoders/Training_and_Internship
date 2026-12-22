import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/rbac.middleware.js";
import { validateBody, validateParams } from "../../middlewares/validate.middleware.js";
import * as commentController from "../comments/comment.controller.js";
import { createCommentSchema } from "../comments/comment.schema.js";
import * as ticketController from "./ticket.controller.js";
import { createTicketSchema, ticketIdParamSchema, updateTicketSchema } from "./ticket.schema.js";
import * as aiController from "../ai/ai.controller.js";

const router = Router();
router.use(authenticate); // Niche ke saare ticket routes par login zaroori hai

router.get("/", ticketController.list);
router.post("/", validateBody(createTicketSchema), ticketController.create);
router.get("/:id", validateParams(ticketIdParamSchema), ticketController.getById);
router.patch(
  "/:id",
  validateParams(ticketIdParamSchema),
  requireRole("AGENT", "SUPERVISOR", "ADMIN"),
  validateBody(updateTicketSchema),
  ticketController.update
);

// Role-based manual escalation: AGENT -> SUPERVISOR -> ADMIN
router.post(
  "/:id/escalate",
  validateParams(ticketIdParamSchema),
  requireRole("AGENT", "SUPERVISOR"),
  ticketController.escalate
);

// Role-scoped delete: USER hides from own view; Staff removes globally
router.delete("/:id", validateParams(ticketIdParamSchema), ticketController.remove);

// Close ticket: USER (creator) and Staff can close a ticket
router.post("/:id/close", validateParams(ticketIdParamSchema), ticketController.close);

// Ticket comments endpoint (POST /api/tickets/:id/comments)
router.post(
  "/:id/comments",
  validateParams(ticketIdParamSchema),
  validateBody(createCommentSchema),
  commentController.create
);

// On-demand AI endpoints (Sirf Support Staff ke liye, rate-limited to protect Gemini quota)
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { success: false, message: "Too many AI requests. Please wait a few minutes." },
});

router.post(
  "/:id/ai/summarize",
  aiLimiter,
  validateParams(ticketIdParamSchema),
  requireRole("AGENT", "SUPERVISOR", "ADMIN"),
  aiController.summarize
);

router.post(
  "/:id/ai/draft-reply",
  aiLimiter,
  validateParams(ticketIdParamSchema),
  requireRole("AGENT", "SUPERVISOR", "ADMIN"),
  aiController.draftReply
);

router.post(
  "/:id/ai/retry",
  aiLimiter,
  validateParams(ticketIdParamSchema),
  requireRole("AGENT", "SUPERVISOR", "ADMIN"),
  aiController.retryTriage
);

export default router;
