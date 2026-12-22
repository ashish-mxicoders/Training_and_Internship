import { prisma } from "../src/config/prisma.js";
import { seedDepartments } from "./seeds/departments.seed.js";
import { seedTickets } from "./seeds/tickets.seed.js";
import { seedUsers } from "./seeds/users.seed.js";

async function clearDatabase() {
  // Child tables pehle delete honge (FK constraints ki wajah se)
  await prisma.auditLog.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();
  console.log("🗑️  Cleared all existing data");
}

async function main() {
  if (process.argv.includes("--reset")) {
    await clearDatabase();
  }

  // Order important hai: Departments -> Users -> Tickets (with comments & audit logs)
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
