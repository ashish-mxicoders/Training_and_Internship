import { prisma } from "../../src/config/prisma.js";
import { Priority, TicketStatus } from "../../src/generated/prisma/client.js";

export async function seedTickets() {
  // Idempotent guard: agar tickets pehle se hain toh dubara duplicate mat banao
  const existingCount = await prisma.ticket.count();
  if (existingCount > 0) {
    console.log(`⏭️  ${existingCount} tickets already exist, skipping ticket seed.`);
    return;
  }

  const customer = await prisma.user.findUnique({ where: { email: "user@pilot.com" } });
  const agent = await prisma.user.findUnique({ where: { email: "agent@pilot.com" } });

  if (!customer) {
    console.warn("⚠️  Customer user@pilot.com not found, skipping ticket seed.");
    return;
  }

  const techDept = await prisma.department.findUnique({ where: { name: "Technical Support" } });
  const billingDept = await prisma.department.findUnique({ where: { name: "Billing & Payments" } });
  const accountDept = await prisma.department.findUnique({ where: { name: "Account & Access" } });

  const sampleTickets = [
    {
      title: "Unable to export monthly invoice PDF",
      description: "Clicking Download PDF on the Billing page returns a 500 error since yesterday.",
      status: TicketStatus.OPEN,
      priority: Priority.HIGH,
      creatorId: customer.id,
      assigneeId: null,
      departmentId: billingDept?.id ?? null,
    },
    {
      title: "App crashes when uploading large PNG attachments",
      description: "Uploading screenshots over 4MB freezes the browser tab on Chrome.",
      status: TicketStatus.IN_PROGRESS,
      priority: Priority.URGENT,
      creatorId: customer.id,
      assigneeId: agent?.id ?? null,
      departmentId: techDept?.id ?? null,
    },
    {
      title: "Need role upgrade for team member",
      description: "Please grant Agent access to our new support teammate.",
      status: TicketStatus.WAITING_ON_CUSTOMER,
      priority: Priority.MEDIUM,
      creatorId: customer.id,
      assigneeId: agent?.id ?? null,
      departmentId: accountDept?.id ?? null,
    },
    {
      title: "Dark mode contrast looks great on dashboard",
      description: "Just sharing feedback—no issues found, thank you!",
      status: TicketStatus.RESOLVED,
      priority: Priority.LOW,
      creatorId: customer.id,
      assigneeId: agent?.id ?? null,
      departmentId: techDept?.id ?? null,
    },
  ];

  await prisma.ticket.createMany({ data: sampleTickets });
  console.log(`✅ Seeded ${sampleTickets.length} sample tickets`);
}
