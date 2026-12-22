import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

// Higher-order function: ek Zod schema leta hai aur Express middleware return karta hai
export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    // .parse() fail hone par ZodError throw karega -> global errorHandler pakad lega
    req.body = schema.parse(req.body);
    next();
  };
}

// Route params (?id / :id) validate karne ke liye reusable middleware (e.g., UUID check)
export function validateParams<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    schema.parse(req.params);
    next();
  };
}