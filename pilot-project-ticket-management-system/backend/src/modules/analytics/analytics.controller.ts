import type { NextFunction, Request, Response } from "express";
import { analyticsQuerySchema } from "./analytics.schema.js";
import * as analyticsService from "./analytics.service.js";

export async function overview(req: Request, res: Response, next: NextFunction) {
  try {
    const { range } = analyticsQuerySchema.parse(req.query);
    const data = await analyticsService.getAnalyticsOverview(range);
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}