import bcrypt from "bcryptjs";
import { prisma } from "../../src/config/prisma.js";
import { Role } from "../../src/generated/prisma/client.js";

export async function seedUsers() {
  const passwordHash = await bcrypt.hash("Password@123", 10);

  // Support Agent ko default Technical Support department se link karne ke liye fetch karein
  const techDept = await prisma.department.findUnique({
    where: { name: "Technical Support" },
  });

  const users = [
    { name: "System Admin", email: "admin@pilot.com", role: Role.ADMIN, departmentId: null },
    { name: "Team Supervisor", email: "supervisor@pilot.com", role: Role.SUPERVISOR, departmentId: null },
    {
      name: "Support Agent",
      email: "agent@pilot.com",
      role: Role.AGENT,
      departmentId: techDept?.id ?? null,
    },
    { name: "Demo Customer", email: "user@pilot.com", role: Role.USER, departmentId: null },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      // Agar agent pehle se exist karta hai toh usko departmentId link kar do
      update: u.departmentId ? { departmentId: u.departmentId } : {},
      create: {
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        departmentId: u.departmentId,
      },
    });
  }

  console.log("✅ Seeded 4 users (Password: Password@123)");
}
