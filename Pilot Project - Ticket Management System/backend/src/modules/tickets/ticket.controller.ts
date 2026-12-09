import type { NextFunction, Request, Response } from "express";
import { listTicketsQuerySchema } from "./ticket.schema.js";
import * as ticketService from "./ticket.service.js";

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const ticket = await ticketService.createTicket(req.user!.userId, req.body);
    res.status(201).json({ success: true, ticket });
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    // Query params (?page=1&status=OPEN) ko Zod se parse & coerce karein
    const query = listTicketsQuerySchema.parse(req.query);
    const result = await ticketService.listTickets(req.user!, query);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const ticket = await ticketService.getTicketById(req.params.id as string, req.user!);
    res.json({ success: true, ticket });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const ticket = await ticketService.updateTicket(req.params.id as string, req.user!, req.body);
    res.json({ success: true, ticket });
  } catch (err) {
    next(err);
  }
}
