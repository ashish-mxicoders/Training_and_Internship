import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateDepartmentInput } from "./department.schema.js";

export async function listDepartments() {
  return prisma.department.findMany({
    select: { id: true, name: true, description: true },
    orderBy: { name: "asc" },
  });
}

export async function createDepartment(input: CreateDepartmentInput) {
  const existing = await prisma.department.findUnique({ where: { name: input.name } });
  if (existing) {
    throw new AppError(409, "Department already exists.");
  }

  return prisma.department.create({
    data: {
      name: input.name,
      description: input.description ?? null,
    },
    select: { id: true, name: true, description: true },
  });
}