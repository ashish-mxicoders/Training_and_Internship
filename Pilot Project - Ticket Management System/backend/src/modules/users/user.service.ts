import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { UpdateUserAdminInput } from "./user.schema.js";

  const USER_ADMIN_SELECT = {
    id: true,
    name: true,
    email: true,
    role: true,
    isActive: true,
    departmentId: true,
    department: { select: { id: true, name: true } },
    createdAt: true,
  } satisfies Prisma.UserSelect;

export async function listStaffUsers() {
  return prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ["AGENT", "SUPERVISOR", "ADMIN"] },
    },
    select: { id: true, name: true, email: true, role: true, departmentId: true },
    orderBy: { name: "asc" },
  });
}

export async function listAllUsers() {
  return prisma.user.findMany({
    select: USER_ADMIN_SELECT,
    orderBy: { createdAt: "desc" },
  });
}

export async function updateUserByAdmin(
  targetUserId: string,
  actorUser: { userId: string; role: "USER" | "AGENT" | "SUPERVISOR" | "ADMIN" },
  input: UpdateUserAdminInput
) {
  const existing = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!existing) {
    throw new AppError(404, "User not found.");
  }

  if (targetUserId === actorUser.userId) {
    if (input.isActive === false) {
      throw new AppError(400, "You cannot deactivate your own account.");
    }
    if (input.role && input.role !== actorUser.role) {
      throw new AppError(400, "You cannot change your own role.");
    }
  }

  // Supervisor RBAC: cannot modify ADMIN/SUPERVISOR accounts, and cannot promote anyone to ADMIN/SUPERVISOR
  if (actorUser.role === "SUPERVISOR") {
    if (existing.role === "ADMIN" || existing.role === "SUPERVISOR") {
      throw new AppError(
        403,
        "Forbidden: Supervisors cannot modify supervisor or admin accounts."
      );
    }
    if (input.role && input.role !== "USER" && input.role !== "AGENT") {
      throw new AppError(
        403,
        "Forbidden: Supervisors can only assign USER or AGENT roles."
      );
    }
  }

  if (input.departmentId) {
    const dept = await prisma.department.findUnique({ where: { id: input.departmentId } });
    if (!dept) {
      throw new AppError(404, "Department not found.");
    }
  }

  const data: Prisma.UserUncheckedUpdateInput = {};
  if (input.role !== undefined) data.role = input.role;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  if (input.departmentId !== undefined) data.departmentId = input.departmentId;

  return prisma.user.update({
    where: { id: targetUserId },
    data,
    select: USER_ADMIN_SELECT,
  });
}