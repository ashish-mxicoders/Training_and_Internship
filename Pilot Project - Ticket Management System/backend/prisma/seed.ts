import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";
import { Role } from "../src/generated/prisma/client.js";

async function main() {
  const passwordHash = await bcrypt.hash("Password@123", 10);

  const users = [
    { name: "System Admin", email: "admin@pilot.com", role: Role.ADMIN },
    { name: "Team Supervisor", email: "supervisor@pilot.com", role: Role.SUPERVISOR },
    { name: "Support Agent", email: "agent@pilot.com", role: Role.AGENT },
    { name: "Demo Customer", email: "user@pilot.com", role: Role.USER },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
      },
    });
  }

  console.log("✅ Seeded 4 users (Password: Password@123)");
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });