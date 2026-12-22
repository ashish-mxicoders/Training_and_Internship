import { Worker } from "bullmq";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { redisConnection } from "../config/redis.js";
import { triageTicketWithAI } from "../modules/ai/ai.service.js";
import { emitWebhookEvent } from "../utils/webhook.js";
import { enqueuePendingTickets } from "./ticket.queue.js";

interface TriageJobData {
  ticketId: string;
}

export function startTicketWorker() {
  const worker = new Worker<TriageJobData>(
    "ticket-triage",
    async (job) => {
      const { ticketId } = job.data;
      await job.updateProgress(10);
      await job.log(`Starting AI triage for ticket ${ticketId}`);
      logger.info({ ticketId, jobId: job.id }, "🤖 Starting AI triage job");

      const [ticket, departments] = await Promise.all([
        prisma.ticket.findUnique({ where: { id: ticketId } }),
        prisma.department.findMany({ select: { id: true, name: true } }),
      ]);

      if (!ticket) {
        await job.log("Ticket not found, skipping");
        logger.warn({ ticketId }, "Ticket not found for AI triage, skipping");
        return { skipped: true, reason: "Ticket not found" };
      }

      // Agar GEMINI_API_KEY .env me nahi hai toh graceful skip
      if (!env.GEMINI_API_KEY) {
        await prisma.ticket.update({
          where: { id: ticketId },
          data: { aiStatus: "SKIPPED" },
        });
        await job.updateProgress(100);
        return { skipped: true, reason: "GEMINI_API_KEY missing" };
      }

      await job.updateProgress(40);
      await job.log("Calling Gemini AI for structured triage...");

      const result = await triageTicketWithAI(
        ticket.title,
        ticket.description,
        departments.map((d) => d.name)
      );

      await job.updateProgress(80);
      await job.log(`Gemini classified: ${result.sentiment} | ${result.priority} | dept=${result.departmentName ?? "none"}`);

      // Agar customer ne department nahi chuna tha, toh AI suggested department match karo
      const matchedDept =
        !ticket.departmentId && result.departmentName
          ? departments.find(
              (d) => d.name.toLowerCase() === result.departmentName?.toLowerCase()
            )
          : undefined;

      // Step 4: Matched department ke least-busy active AGENT ko auto-assign karo
      const targetDepartmentId = matchedDept?.id ?? ticket.departmentId;
      let autoAssigneeId: string | undefined;

      if (!ticket.assigneeId && targetDepartmentId) {
        const deptAgents = await prisma.user.findMany({
          where: {
            isActive: true,
            role: "AGENT",
            departmentId: targetDepartmentId,
          },
          select: {
            id: true,
            _count: {
              select: {
                assignedTickets: {
                  where: {
                    deletedAt: null,
                    status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER"] },
                  },
                },
              },
            },
          },
        });

        deptAgents.sort(
          (a, b) => a._count.assignedTickets - b._count.assignedTickets
        );
        autoAssigneeId = deptAgents[0]?.id;
      }

      // AI auto-triage priority/sentiment/department/assignee set karta hai;
      // Escalation ab human decision hai (AGENT -> SUPERVISOR -> ADMIN)
      await prisma.$transaction(async (tx) => {
        await tx.ticket.update({
          where: { id: ticketId },
          data: {
            aiStatus: "COMPLETED",
            aiSentiment: result.sentiment,
            aiReasoning: result.reasoning,
            priority: result.priority,
            ...(matchedDept ? { departmentId: matchedDept.id } : {}),
            ...(autoAssigneeId ? { assigneeId: autoAssigneeId } : {}),
          },
        });

        await tx.auditLog.create({
          data: {
            action: "AI_TRIAGED",
            oldValue: ticket.priority,
            newValue: `${result.priority} | ${result.sentiment}`,
            ticketId,
            actorId: ticket.creatorId,
          },
        });
      });

      await job.updateProgress(100);
      logger.info(
        {
          ticketId,
          sentiment: result.sentiment,
          priority: result.priority,
          autoAssigneeId: autoAssigneeId ?? null,
        },
        "✅ AI triage completed"
      );

      // Return value Bull Board ke "returnValue" me dikhega!
      return {
        sentiment: result.sentiment,
        priority: result.priority,
        department: matchedDept?.name ?? ticket.departmentId ?? null,
        assigneeId: autoAssigneeId ?? ticket.assigneeId ?? null,
        reasoning: result.reasoning,
      };
    },
    { connection: redisConnection }
  );

  // Sab retry attempts fail hone ke baad DB me FAILED mark karo
  worker.on("failed", async (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, "❌ AI triage job failed");
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      await prisma.ticket
        .update({
          where: { id: job.data.ticketId },
          data: { aiStatus: "FAILED" },
        })
        .catch(() => {});
    }
  });

  logger.info("👷 BullMQ ticket-triage worker started");
  void enqueuePendingTickets();
  void autoCloseStaleResolvedTickets();
  void cleanupExpiredRefreshTokens();
  setInterval(() => {
    void autoCloseStaleResolvedTickets();
    void cleanupExpiredRefreshTokens();
  }, 60 * 60 * 1000);
  return worker;
}

// Expired refresh tokens ko periodically purge karo taaki DB table bloat na ho
async function cleanupExpiredRefreshTokens() {
  try {
    const res = await prisma.refreshToken.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    if (res.count > 0) {
      logger.info({ count: res.count }, "🧹 Cleaned up expired refresh tokens");
    }
  } catch (err) {
    logger.error({ err }, "Failed to clean up expired refresh tokens");
  }
}

// Step 5: 48 hours se zyada RESOLVED tickets par koi comment na aaye toh auto-close karo
async function autoCloseStaleResolvedTickets() {
  try {
    const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const staleTickets = await prisma.ticket.findMany({
      where: {
        deletedAt: null,
        status: "RESOLVED",
        updatedAt: { lt: twoDaysAgo },
        comments: { none: { createdAt: { gte: twoDaysAgo } } },
      },
      include: { creator: { select: { email: true, name: true } } },
    });

    for (const t of staleTickets) {
      await prisma.$transaction([
        prisma.ticket.update({
          where: { id: t.id },
          data: { status: "CLOSED" },
        }),
        prisma.auditLog.create({
          data: {
            action: "STATUS_CHANGED",
            oldValue: "RESOLVED",
            newValue: "CLOSED",
            ticketId: t.id,
            actorId: t.creatorId,
          },
        }),
      ]);

      void emitWebhookEvent("ticket.auto_closed", {
        ticketId: t.id,
        ticketNumber: t.ticketNumber,
        title: t.title,
        userEmail: t.creator.email,
        userName: t.creator.name,
      });
    }

    if (staleTickets.length > 0) {
      logger.info(
        { count: staleTickets.length },
        "🔒 Auto-closed stale RESOLVED tickets (48h+ inactivity)"
      );
    }
  } catch (err) {
    logger.error({ err }, "Failed to run 48h auto-close job");
  }
}