import type { NextFunction, Request, Response } from "express";
import { assertTicketReadAccess } from "../tickets/ticket.service.js";
import * as aiService from "./ai.service.js";

export async function summarize(req: Request, res: Response, next: NextFunction) {
  try {
    const ticketId = req.params.id as string;
    // Security: check karo ki Agent is ticket ko access karne ke liye authorized hai
    await assertTicketReadAccess(ticketId, req.user!);

    const result = await aiService.summarizeTicket(ticketId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function draftReply(req: Request, res: Response, next: NextFunction) {
  try {
    const ticketId = req.params.id as string;
    await assertTicketReadAccess(ticketId, req.user!);

    const result = await aiService.draftAgentReply(ticketId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function retryTriage(req: Request, res: Response, next: NextFunction) {
  try {
    const ticketId = req.params.id as string;
    await assertTicketReadAccess(ticketId, req.user!);

    const result = await aiService.retryTicketTriage(ticketId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}