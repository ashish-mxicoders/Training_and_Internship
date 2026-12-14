import bcrypt from "bcryptjs";
import { prisma } from "../../src/config/prisma.js";
import { Role } from "../../src/generated/prisma/client.js";

export async function seedUsers() {
  const passwordHash = await bcrypt.hash("Password@123", 10);

  const departments = await prisma.department.findMany({
    select: { id: true, name: true },
  });
  const deptByName = new Map(departments.map((d) => [d.name, d.id]));

  const users = [
    { name: "System Admin", email: "admin@pilot.com", role: Role.ADMIN, dept: null },
    { name: "Rohan Mehta", email: "supervisor@pilot.com", role: Role.SUPERVISOR, dept: null },
    { name: "Priya Sharma", email: "priya.lead@pilot.com", role: Role.SUPERVISOR, dept: null },
    { name: "Support Agent", email: "agent@pilot.com", role: Role.AGENT, dept: "Technical Support" },
    { name: "Karan Verma", email: "karan.billing@pilot.com", role: Role.AGENT, dept: "Billing & Payments" },
    { name: "Neha Patel", email: "neha.devops@pilot.com", role: Role.AGENT, dept: "DevOps & Infrastructure" },
    { name: "Demo Customer", email: "user@pilot.com", role: Role.USER, dept: null },
    { name: "Ananya Iyer", email: "ananya@acme.io", role: Role.USER, dept: null },
    { name: "Vikram Singh", email: "vikram@startup.in", role: Role.USER, dept: null },
  ];

  for (const u of users) {
    const departmentId = u.dept ? (deptByName.get(u.dept) ?? null) : null;
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, departmentId },
      create: {
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        departmentId,
      },
    });
  }

  console.log(`✅ Seeded ${users.length} users (Password: Password@123)`);
}
