import { prisma } from "../../config/prisma.js";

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