import type { NextFunction, Request, Response } from "express";
import type { Role } from "../generated/prisma/client.js";
import { AppError } from "../utils/AppError.js";

// Rest parameter (...allowedRoles): jitne chahe roles pass kar sakte ho

export function requireRole(...allowedRoles:Role[]){
    return (req: Request, _res: Response, next: NextFunction) : void =>{
        if(!req.user){
            throw new AppError(401, "Authentication required.")
        }
         if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(403, "Forbidden: You do not have permission for this action.");
    }

    next();
    }
    
}