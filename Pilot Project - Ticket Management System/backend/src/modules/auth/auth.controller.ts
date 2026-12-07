import type { NextFunction, Request, Response } from "express";
import { env } from "../../config/env.js";
import * as authService from "./auth.service.js"

const COOKIE_OPTIONS = {
  httpOnly: true, // Browser JS (document.cookie) isko padh nahi sakta -> XSS se safe!
  sameSite: "lax" as const, // CSRF protection ke saath cross-port localhost pe kaam karta hai
  secure: env.NODE_ENV === "production", // Prod me sirf HTTPS pe bhejega
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

export async function register(req: Request, res: Response, next: NextFunction) {
  try{
    const result = await authService.registerUser(req.body);
    res.cookie("token", result.token, COOKIE_OPTIONS);
    res.status(201).json({success:true, ...result})
  }catch(err){
    next(err)
  }
}


//login controller
export async function login(req: Request, res: Response, next: NextFunction) {
  try{
    const result = await authService.loginUser(req.body);
    res.cookie("token", result.token, COOKIE_OPTIONS);
    res.json({ success: true, ...result });
  }catch(err){
    next(err)
  }
}

export function logout(_req:Request, res:Response){
  res.clearCookie("token");
  res.json({success:true, message : "Logged out succesfully"})
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getCurrentUser(req.user!.userId);
    res.json({ success: true, user }); // <-- Ye line missing thi! Isliye request hang ho rahi thi
  } catch (err) {
    next(err);
  }
}
