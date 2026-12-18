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

export async function listAll(_req: Request, res: Response, next: NextFunction) {
  try {
    const users = await userService.listAllUsers();
    res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
}

export async function updateByAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.updateUserByAdmin(
      req.params.id as string,
      { userId: req.user!.userId, role: req.user!.role },
      req.body
    );
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}