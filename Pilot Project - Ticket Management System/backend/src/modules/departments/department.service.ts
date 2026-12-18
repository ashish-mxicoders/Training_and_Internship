import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateDepartmentInput, UpdateDepartmentInput } from "./department.schema.js";

const DEPARTMENT_SELECT = {
  id: true,
  name: true,
  description: true,
  _count: { select: { users: true, tickets: true } },
} satisfies Prisma.DepartmentSelect;

export async function listDepartments() {
  return prisma.department.findMany({
    select: DEPARTMENT_SELECT,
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
    select: DEPARTMENT_SELECT,
  });
}

export async function updateDepartment(id: string, input: UpdateDepartmentInput) {
  const existing = await prisma.department.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Department not found.");
  }

  if (input.name && input.name !== existing.name) {
    const duplicate = await prisma.department.findUnique({ where: { name: input.name } });
    if (duplicate) {
      throw new AppError(409, "Another department with this name already exists.");
    }
  }

  const data: Prisma.DepartmentUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description;

  return prisma.department.update({
    where: { id },
    data,
    select: DEPARTMENT_SELECT,
  });
}

export async function deleteDepartment(id: string) {
  const existing = await prisma.department.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Department not found.");
  }

  await prisma.department.delete({ where: { id } });
  return { id };
}