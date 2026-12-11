import type { NextFunction, Request, Response } from "express";
import * as commentService from "./comment.service.js";

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const comment = await commentService.addComment(
      req.params.id as string,
      req.user!,
      req.body
    );
    res.status(201).json({ success: true, comment });
  } catch (err) {
    next(err);
  }
}
