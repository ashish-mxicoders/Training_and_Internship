import { prisma } from "../../src/config/prisma.js";

export async function seedDepartments() {
  const departments = [
    { name: "Technical Support", description: "Bugs, crashes, API & login issues" },
    { name: "Billing & Payments", description: "Invoices, refunds & subscriptions" },
    { name: "Account & Access", description: "Permissions, roles & password resets" },
    { name: "General Inquiry", description: "Product questions & feedback" },
  ];

  for (const dept of departments) {
    await prisma.department.upsert({
      where: { name: dept.name },
      update: {},
      create: dept,
    });
  }
  console.log("✅ Seeded 4 departments");
}