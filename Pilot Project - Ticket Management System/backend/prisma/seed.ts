import { prisma } from "../src/config/prisma.js";
import { seedDepartments } from "./seeds/departments.seed.js";
import { seedTickets } from "./seeds/tickets.seed.js";
import { seedUsers } from "./seeds/users.seed.js";

async function main() {
  // Order important hai: pehle Departments -> phir Users (agent ko dept link) -> phir Tickets
  await seedDepartments();
  await seedUsers();
  await seedTickets();
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
