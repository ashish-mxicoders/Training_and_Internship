import { prisma } from "../../src/config/prisma.js";
import {
  AiStatus,
  AuditAction,
  Priority,
  Role,
  Sentiment,
  TicketStatus,
} from "../../src/generated/prisma/client.js";

const SAMPLE_TOPICS = [
  {
    title: "Production checkout returning 502 Bad Gateway",
    description: "Customers in EU region see 502 errors during Stripe checkout since 09:30 UTC.",
    dept: "DevOps & Infrastructure",
  },
  {
    title: "Double charge on annual Pro subscription",
    description: "Card ending in 4242 was charged twice for invoice #INV-8821. Need an immediate refund.",
    dept: "Billing & Payments",
  },
  {
    title: "SSO SAML login redirects to 404 callback",
    description: "After Okta authentication, users land on /auth/callback/404 instead of the dashboard.",
    dept: "Integrations & SSO",
  },
  {
    title: "App crashes when uploading large PNG attachments",
    description: "Uploading screenshots larger than 4MB freezes Chrome and crashes the ticket modal.",
    dept: "Technical Support",
  },
  {
    title: "Webhook deliveries timing out after 5 seconds",
    description: "Our endpoint receives duplicate retries because PilotDesk times out early.",
    dept: "API & Webhooks",
  },
  {
    title: "Need 2FA reset for locked admin account",
    description: "Lost authenticator device and backup codes; unable to access workspace settings.",
    dept: "Account & Access",
  },
  {
    title: "CSV export missing custom date range rows",
    description: "Exporting analytics for last 30 days only downloads the first 10 records.",
    dept: "Data & Analytics",
  },
  {
    title: "iOS app push notifications delayed by 20 minutes",
    description: "Urgent ticket alerts on iOS 18 arrive long after desktop notifications.",
    dept: "Mobile Apps (iOS/Android)",
  },
  {
    title: "Request SOC2 Type II compliance report",
    description: "Our infosec team needs the latest SOC2 attestation before annual renewal.",
    dept: "Security & Compliance",
  },
  {
    title: "Enterprise workspace migration from Zendesk",
    description: "Need help importing 12,000 historical tickets and mapping custom fields.",
    dept: "Enterprise Onboarding",
  },
  {
    title: "GDPR data erasure request for former employee",
    description: "Please anonymize personal records associated with user ID usr_9921.",
    dept: "Legal & Privacy",
  },
  {
    title: "Question about annual team seat discounting",
    description: "We are scaling from 15 to 40 agents next quarter. Do you offer volume tiers?",
    dept: "General Inquiry",
  },
];

const STATUSES: TicketStatus[] = [
  TicketStatus.OPEN,
  TicketStatus.IN_PROGRESS,
  TicketStatus.WAITING_ON_CUSTOMER,
  TicketStatus.RESOLVED,
  TicketStatus.CLOSED,
];

const PRIORITIES: Priority[] = [
  Priority.LOW,
  Priority.MEDIUM,
  Priority.HIGH,
  Priority.URGENT,
];

const SENTIMENTS: Sentiment[] = [
  Sentiment.POSITIVE,
  Sentiment.NEUTRAL,
  Sentiment.NEGATIVE,
  Sentiment.ANGRY,
];

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

export async function seedTickets() {
  const [users, departments] = await Promise.all([
    prisma.user.findMany({ where: { isActive: true } }),
    prisma.department.findMany(),
  ]);

  const customers = users.filter((u) => u.role === Role.USER);
  const agents = users.filter((u) => u.role === Role.AGENT);
  const supervisors = users.filter((u) => u.role === Role.SUPERVISOR);
  const admins = users.filter((u) => u.role === Role.ADMIN);
  const deptByName = new Map(departments.map((d) => [d.name, d.id]));

  if (customers.length === 0 || agents.length === 0) {
    throw new Error("Run users seed before tickets seed.");
  }

  for (let i = 0; i < 100; i++) {
    const topic = SAMPLE_TOPICS[i % SAMPLE_TOPICS.length]!;
    const creator = customers[i % customers.length]!;
    const status = STATUSES[i % STATUSES.length]!;
    const priority = PRIORITIES[(i * 3) % PRIORITIES.length]!;

    // Spread createdAt across last 30 days so Analytics trend charts look rich
    const daysBack = i % 30;
    const createdAt = hoursAgo(daysBack * 24 + (i % 18) + 2);
    const updatedAt = hoursAgo(Math.max(1, daysBack * 24 - 1));

    // Edge cases:
    // - Every 10th ticket has no department (Unassigned department)
    const departmentId =
      i % 10 === 9 ? null : (deptByName.get(topic.dept) ?? departments[i % departments.length]!.id);

    // - Every 6th ticket is unassigned (no assigneeId)
    const matchingAgents = departmentId
      ? agents.filter((a) => a.departmentId === departmentId)
      : [];
    const pool = matchingAgents.length > 0 ? matchingAgents : agents;
    const assignee = i % 6 === 5 ? null : pool[i % pool.length]!;

    // - AI Status mix: 88 COMPLETED, 4 PENDING, 5 FAILED, 3 SKIPPED
    let aiStatus: AiStatus = AiStatus.COMPLETED;
    if (i >= 96) aiStatus = AiStatus.PENDING;
    else if (i >= 91) aiStatus = AiStatus.FAILED;
    else if (i >= 88) aiStatus = AiStatus.SKIPPED;

    const aiSentiment =
      aiStatus === AiStatus.COMPLETED ? SENTIMENTS[i % SENTIMENTS.length]! : null;

    const aiReasoning =
      aiStatus === AiStatus.COMPLETED
        ? `Classified as ${priority} priority with ${aiSentiment} customer tone based on "${topic.title}".`
        : null;

    const aiSummary =
      aiStatus === AiStatus.COMPLETED && i % 3 === 0
        ? `- Customer reported: ${topic.title}\n- Assigned team: ${topic.dept}\n- Current status: ${status}`
        : null;

    // - Escalations: 12% escalated to SUPERVISOR, 6% escalated to ADMIN
    let isEscalated = false;
    let escalatedToRole: Role | null = null;
    if (i % 17 === 0) {
      isEscalated = true;
      escalatedToRole = Role.ADMIN;
    } else if (i % 9 === 0) {
      isEscalated = true;
      escalatedToRole = Role.SUPERVISOR;
    }

    // - Soft delete edge cases:
    //   2 tickets hidden only by user (userDeletedAt set, still visible to staff)
    //   2 tickets globally deleted by staff (deletedAt set)
    const userDeletedAt = i === 14 || i === 37 ? hoursAgo(12) : null;
    const deletedAt = i === 55 || i === 77 ? hoursAgo(6) : null;

    const ticket = await prisma.ticket.create({
      data: {
        title: `${topic.title} (#${i + 1})`,
        description: `${topic.description}\n\nEnvironment: Production | Ticket Batch Ref: SEED-${i + 1}`,
        status,
        priority,
        creatorId: creator.id,
        assigneeId: assignee?.id ?? null,
        departmentId,
        isEscalated,
        escalatedToRole,
        aiStatus,
        aiSentiment,
        aiReasoning,
        aiSummary,
        userDeletedAt,
        deletedAt,
        createdAt,
        updatedAt,
      },
    });

    // Comments: multi-turn public + internal notes on 75% of tickets
    if (i % 4 !== 0) {
      const responder = assignee ?? agents[0]!;
      await prisma.comment.create({
        data: {
          body: `Hi ${creator.name}, thanks for reporting this. We are investigating "${topic.title}".`,
          isInternal: false,
          ticketId: ticket.id,
          authorId: responder.id,
          createdAt: new Date(createdAt.getTime() + 20 * 60 * 1000),
        },
      });

      await prisma.comment.create({
        data: {
          body: `Internal note: Checked service logs for batch SEED-${i + 1}; reproducing locally.`,
          isInternal: true,
          ticketId: ticket.id,
          authorId: responder.id,
          createdAt: new Date(createdAt.getTime() + 35 * 60 * 1000),
        },
      });

      if (i % 2 === 0) {
        await prisma.comment.create({
          data: {
            body: "Thank you for the quick update! Please let me know once it is fixed.",
            isInternal: false,
            ticketId: ticket.id,
            authorId: creator.id,
            createdAt: new Date(createdAt.getTime() + 50 * 60 * 1000),
          },
        });
      }
    }

    // Audit logs: TICKET_CREATED + relevant lifecycle events
    const auditLogs: {
      action: AuditAction;
      oldValue: string | null;
      newValue: string | null;
      actorId: string;
      createdAt: Date;
    }[] = [
      {
        action: AuditAction.TICKET_CREATED,
        oldValue: null,
        newValue: TicketStatus.OPEN,
        actorId: creator.id,
        createdAt,
      },
    ];

    if (aiStatus === AiStatus.COMPLETED && aiSentiment) {
      auditLogs.push({
        action: AuditAction.AI_TRIAGED,
        oldValue: Priority.MEDIUM,
        newValue: `${priority} | ${aiSentiment}`,
        actorId: creator.id,
        createdAt: new Date(createdAt.getTime() + 2 * 60 * 1000),
      });
    }

    if (assignee) {
      auditLogs.push({
        action: AuditAction.ASSIGNED,
        oldValue: "Unassigned",
        newValue: assignee.id,
        actorId: supervisors[0]?.id ?? assignee.id,
        createdAt: new Date(createdAt.getTime() + 10 * 60 * 1000),
      });
    }

    if (status !== TicketStatus.OPEN) {
      auditLogs.push({
        action: AuditAction.STATUS_CHANGED,
        oldValue: TicketStatus.OPEN,
        newValue: status,
        actorId: assignee?.id ?? supervisors[0]?.id ?? admins[0]!.id,
        createdAt: new Date(createdAt.getTime() + 45 * 60 * 1000),
      });
    }

    if (isEscalated && escalatedToRole) {
      auditLogs.push({
        action: AuditAction.ESCALATED,
        oldValue: "NONE",
        newValue: escalatedToRole,
        actorId:
          escalatedToRole === Role.ADMIN
            ? (supervisors[0]?.id ?? admins[0]!.id)
            : (assignee?.id ?? agents[0]!.id),
        createdAt: new Date(createdAt.getTime() + 60 * 60 * 1000),
      });
    }

    await prisma.auditLog.createMany({
      data: auditLogs.map((log) => ({
        ...log,
        ticketId: ticket.id,
      })),
    });
  }

  console.log("✅ Seeded 100 tickets with comments, escalations, soft-deletes & audit logs");
}
