import type { NextFunction, Request, Response } from "express";
import { ZodError, success, z } from "zod";
import { AppError } from "../utils/AppError.js";
import { logger } from "../config/logger.js";
import { env } from "../config/env.js";

export function errorHandler(
    err : unknown,
    _req : Request,
    res : Response,
    _next : NextFunction
): void {
    if (err instanceof AppError){
        res.status(err.statusCode).json({
            success:false,
            message:err.message,
        })
        return;
    }

    if ( err instanceof ZodError){
        res.status(400).json({
            success:false,
           message: "Validation failed",
      errors: z.flattenError(err).fieldErrors,
    });
    return;
    }

    logger.error({err} , "Unhandled server error");
    res.status(500).json({
        success:false,
         message: env.NODE_ENV === "production" ? "Internal server error" : String(err),
    })
}