import { z } from "zod";
import { Priority, TicketStatus } from "../../generated/prisma/client.js";

export const createTicketSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150),
  description: z.string().trim().min(5, "Description must be at least 5 characters"),
  priority: z.enum(Priority).optional(),
  departmentId: z.string().uuid("Invalid department ID").optional(),
});

export const updateTicketSchema = z.object({
  status: z.enum(TicketStatus).optional(),
  priority: z.enum(Priority).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
});

export const listTicketsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(TicketStatus).optional(),
  priority: z.enum(Priority).optional(),
  departmentId: z.union([z.string().uuid(), z.literal("NONE")]).optional(),
  assigneeId: z.string().uuid().optional(),
  unassigned: z.enum(["true"]).optional(),
  isEscalated: z.enum(["true"]).optional(),
  aiSentiment: z.enum(["POSITIVE", "NEUTRAL", "NEGATIVE", "ANGRY"]).optional(),
  search: z.string().trim().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid from date (YYYY-MM-DD)").optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid to date (YYYY-MM-DD)").optional(),
});

export const ticketIdParamSchema = z.object({
  id: z.string().uuid("Invalid ticket ID"),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>;