import type { NextFunction, Request, Response } from "express";
import * as userService from "./user.service.js";

export async function listStaff(_req: Request, res: Response, next: NextFunction) {
  try {
    const staff = await userService.listStaffUsers();
    res.json({ success: true, staff });
  } catch (err) {
    next(err);
  }
}