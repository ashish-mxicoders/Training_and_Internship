import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import type { Role } from "../generated/prisma/client.js";
import { AppError } from "../utils/AppError.js";

export interface JwtPayload{
    userId: string;
    role : Role;
}

//// TypeScript Module Augmentation: Express ke Request type me `user` property add kar rahe hain
// Taaki har controller me `req.user` bina `any` ke type-safe mile

declare global{
    namespace Express {
        interface Request {
            user?: JwtPayload
        }
    }
}

export function authenticate(req:Request, _res:Response, next : NextFunction) : void {
    // 1. Pehle HttpOnly cookie check karo, warna Authorization header ("Bearer <token>") check karo
    const cookieToken = req.cookies?.token as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith("Bearer ")? authHeader.slice(7) : undefined
    
    const token = cookieToken ?? bearerToken;
    if(!token){
        throw new AppError(401, "Authentication required. Please log in. ")
    }

    try{
 // 2. Token verify karo aur payload ko req.user me attach karo
 const decoded= jwt.verify(token, env.JWT_SECRET) as JwtPayload;
 req.user = decoded;
 next();
    } catch{
        throw new AppError(401, "Invalid or expired token.")
    }
}