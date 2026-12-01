import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import type { Role } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";

function signToken(userId: string, role: Role): string {
  const options: SignOptions = { expiresIn: env.JWT_EXPIRES_IN as NonNullable<SignOptions["expiresIn"]>,};
  return jwt.sign({ userId, role }, env.JWT_SECRET, options);
}

export async function registerUser(input: RegisterInput){
    const existing = await prisma.user.findUnique({
        where : {email : input.email}
    })
    if(existing){
        throw new AppError(409, "Email is already registered.")
    }

    const passwordHash = await bcrypt.hash(input.password,10);

      // Security: select use karke sirf safe fields return karo (passwordHash kabhi bahar nahi jayega!)
      const user = await prisma.user.create({
        data : {name : input.name , email : input.email , passwordHash},
        select : {id:true, name:true, email:true , role : true , createdAt:true}
      })

      const token = signToken(user.id, user.role);
      return {user, token}
}

export async function loginUser(input:LoginInput){
    const user =await prisma.user.findUnique({
        where : {email : input.email}
    })
    if(!user || !user.isActive){
        throw new AppError(401, "Invalid email or password")
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if(!isMatch){
        throw new AppError(401, "Invalid email or password")
    }

    const token = signToken(user.id , user.role);
    return {
         user: { id: user.id, name: user.name, email: user.email, role: user.role },
    token,
    }
}

export async function getCurrentUser(userId:string){
    const user = await prisma.user.findUnique({
        where : {id:userId},
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
    })
      if (!user) throw new AppError(404, "User not found.");
  return user;
}