import { prisma } from "../../src/config/prisma.js";
import { AuditAction, Priority, TicketStatus } from "../../src/generated/prisma/client.js";

function daysAgo(days: number, hoursOffset = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hoursOffset);
  return d;
}

export async function seedTickets() {
  const existingCount = await prisma.ticket.count();
  if (existingCount > 0) {
    console.log(`⏭️  ${existingCount} tickets already exist, skipping ticket seed.`);
    return;
  }

  const allUsers = await prisma.user.findMany({ select: { id: true, email: true } });
  const allDepts = await prisma.department.findMany({ select: { id: true, name: true } });

  const userByEmail = new Map(allUsers.map((u) => [u.email, u.id]));
  const deptByName = new Map(allDepts.map((d) => [d.name, d.id]));

  const c1 = userByEmail.get("user@pilot.com")!;
  const c2 = userByEmail.get("ananya@acme.io")!;
  const c3 = userByEmail.get("vikram@startup.in")!;

  const aTech = userByEmail.get("agent@pilot.com") ?? null;
  const aBilling = userByEmail.get("karan.billing@pilot.com") ?? null;
  const aDevops = userByEmail.get("neha.devops@pilot.com") ?? null;
  const supervisor = userByEmail.get("supervisor@pilot.com") ?? c1;

  const seedData = [
    {
      title: "Production checkout returning 502 Bad Gateway",
      description:
        "All Stripe webhook callbacks are failing with 502 since 09:30 AM IST. Customers are being charged without order confirmation.",
      status: TicketStatus.OPEN,
      priority: Priority.URGENT,
      creatorId: c2,
      assigneeId: null,
      departmentId: deptByName.get("DevOps & Infrastructure") ?? null,
      createdAt: daysAgo(0, 1),
      comments: [
        { authorId: c2, body: "This is blocking all live orders—please escalate immediately!", isInternal: false },
      ],
    },
    {
      title: "Unable to export monthly invoice PDF",
      description:
        "Clicking Download PDF on the Billing page returns a 500 error for November invoices.",
      status: TicketStatus.IN_PROGRESS,
      priority: Priority.HIGH,
      creatorId: c1,
      assigneeId: aBilling,
      departmentId: deptByName.get("Billing & Payments") ?? null,
      createdAt: daysAgo(0, 3),
      comments: [
        { authorId: aBilling!, body: "Hi, I am checking the invoice PDF worker logs now.", isInternal: false },
        { authorId: aBilling!, body: "Puppeteer memory limit hit on large invoices; bumping limit.", isInternal: true },
      ],
    },
    {
      title: "Double charge on annual Pro subscription",
      description:
        "My corporate card was billed twice for invoice #INV-2049. Need refund for the duplicate transaction.",
      status: TicketStatus.OPEN,
      priority: Priority.URGENT,
      creatorId: c3,
      assigneeId: null,
      departmentId: deptByName.get("Billing & Payments") ?? null,
      createdAt: daysAgo(0, 5),
      comments: [],
    },
    {
      title: "App crashes when uploading large PNG attachments",
      description:
        "Uploading screenshots over 4MB freezes the Chrome browser tab completely.",
      status: TicketStatus.IN_PROGRESS,
      priority: Priority.HIGH,
      creatorId: c1,
      assigneeId: aTech,
      departmentId: deptByName.get("Technical Support") ?? null,
      createdAt: daysAgo(1, 2),
      comments: [
        { authorId: aTech!, body: "Reproduced on Chrome 131. Checking client-side compression.", isInternal: false },
        { authorId: supervisor, body: "Keep priority HIGH until hotfix is deployed.", isInternal: true },
      ],
    },
    {
      title: "SSO SAML login redirects to 404 callback",
      description:
        "Configured Okta SAML metadata, but clicking Sign in with SSO lands on /auth/saml/callback 404.",
      status: TicketStatus.WAITING_ON_CUSTOMER,
      priority: Priority.HIGH,
      creatorId: c2,
      assigneeId: aTech,
      departmentId: deptByName.get("Account & Access") ?? null,
      createdAt: daysAgo(1, 6),
      comments: [
        { authorId: aTech!, body: "Could you share your ACS URL configured in Okta?", isInternal: false },
      ],
    },
    {
      title: "Need Agent role access for 2 new support hires",
      description:
        "Please upgrade accounts for rhea@acme.io and dev@acme.io from USER to AGENT under Technical Support.",
      status: TicketStatus.OPEN,
      priority: Priority.MEDIUM,
      creatorId: c2,
      assigneeId: null,
      departmentId: deptByName.get("Account & Access") ?? null,
      createdAt: daysAgo(2, 1),
      comments: [],
    },
    {
      title: "Docker container healthcheck flaky on staging",
      description:
        "Redis container intermittently marks unhealthy during bulk seed runs on staging CI.",
      status: TicketStatus.IN_PROGRESS,
      priority: Priority.MEDIUM,
      creatorId: c3,
      assigneeId: aDevops,
      departmentId: deptByName.get("DevOps & Infrastructure") ?? null,
      createdAt: daysAgo(3, 4),
      comments: [
        { authorId: aDevops!, body: "Increasing healthcheck timeout from 5s to 10s in compose.", isInternal: true },
      ],
    },
    {
      title: "API rate limit headers missing on 429 responses",
      description:
        "When our integration hits rate limits, Retry-After header is not returned in the response.",
      status: TicketStatus.RESOLVED,
      priority: Priority.MEDIUM,
      creatorId: c3,
      assigneeId: aTech,
      departmentId: deptByName.get("Technical Support") ?? null,
      createdAt: daysAgo(4, 2),
      comments: [
        { authorId: aTech!, body: "Enabled standardHeaders: true on express-rate-limit. Please verify!", isInternal: false },
      ],
    },
    {
      title: "How to export ticket audit logs as CSV?",
      description:
        "Our compliance team needs monthly CSV exports of ticket status changes.",
      status: TicketStatus.WAITING_ON_CUSTOMER,
      priority: Priority.LOW,
      creatorId: c1,
      assigneeId: aTech,
      departmentId: deptByName.get("General Inquiry") ?? null,
      createdAt: daysAgo(5, 3),
      comments: [
        { authorId: aTech!, body: "CSV export is planned for Q1; would JSON API access work for now?", isInternal: false },
      ],
    },
    {
      title: "Dark mode contrast looks great on dashboard",
      description:
        "Just sharing positive feedback on the updated theme and compact table layout!",
      status: TicketStatus.CLOSED,
      priority: Priority.LOW,
      creatorId: c1,
      assigneeId: aTech,
      departmentId: deptByName.get("General Inquiry") ?? null,
      createdAt: daysAgo(7, 0),
      comments: [
        { authorId: aTech!, body: "Thank you for the kind feedback! Closing this ticket.", isInternal: false },
      ],
    },
  ];

  for (const item of seedData) {
    const ticket = await prisma.ticket.create({
      data: {
        title: item.title,
        description: item.description,
        status: item.status,
        priority: item.priority,
        creatorId: item.creatorId,
        assigneeId: item.assigneeId,
        departmentId: item.departmentId,
        createdAt: item.createdAt,
      },
    });

    // Har ticket pe initial TICKET_CREATED audit log + status/assignee logs
    await prisma.auditLog.create({
      data: {
        action: AuditAction.TICKET_CREATED,
        oldValue: null,
        newValue: TicketStatus.OPEN,
        ticketId: ticket.id,
        actorId: item.creatorId,
        createdAt: item.createdAt,
      },
    });

    if (item.assigneeId) {
      await prisma.auditLog.create({
        data: {
          action: AuditAction.ASSIGNED,
          oldValue: "Unassigned",
          newValue: item.assigneeId,
          ticketId: ticket.id,
          actorId: supervisor,
          createdAt: new Date(item.createdAt.getTime() + 10 * 60 * 1000),
        },
      });
    }

    if (item.status !== TicketStatus.OPEN) {
      await prisma.auditLog.create({
        data: {
          action: AuditAction.STATUS_CHANGED,
          oldValue: TicketStatus.OPEN,
          newValue: item.status,
          ticketId: ticket.id,
          actorId: item.assigneeId ?? supervisor,
          createdAt: new Date(item.createdAt.getTime() + 20 * 60 * 1000),
        },
      });
    }

    for (const c of item.comments) {
      if (!c.authorId) continue;
      await prisma.comment.create({
        data: {
          body: c.body,
          isInternal: c.isInternal,
          ticketId: ticket.id,
          authorId: c.authorId,
          createdAt: new Date(item.createdAt.getTime() + 30 * 60 * 1000),
        },
      });
    }
  }

  console.log(`✅ Seeded ${seedData.length} tickets with comments & audit logs`);
}
