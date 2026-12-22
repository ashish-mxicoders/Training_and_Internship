import type { NextFunction, Request, Response } from "express";
import { ZodError, z } from "zod";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/AppError.js";

function getPrismaErrorCode(err: unknown): string | null {
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code?: unknown }).code === "string"
  ) {
    return (err as { code: string }).code;
  }
  return null;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: z.flattenError(err).fieldErrors,
    });
    return;
  }

  const prismaCode = getPrismaErrorCode(err);
  if (prismaCode === "P2002") {
    res.status(409).json({
      success: false,
      message: "A record with this unique value already exists.",
    });
    return;
  }
  if (prismaCode === "P2025") {
    res.status(404).json({
      success: false,
      message: "Requested record was not found.",
    });
    return;
  }
  if (prismaCode === "P2003") {
    res.status(400).json({
      success: false,
      message: "Invalid reference to a related resource.",
    });
    return;
  }

  logger.error({ err }, "Unhandled server error");
  res.status(500).json({
    success: false,
    message: env.NODE_ENV === "production" ? "Internal server error" : String(err),
  });
}
