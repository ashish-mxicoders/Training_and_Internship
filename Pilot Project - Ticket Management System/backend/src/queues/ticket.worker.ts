import { Worker } from "bullmq";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { redisConnection } from "../config/redis.js";
import { triageTicketWithAI } from "../modules/ai/ai.service.js";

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

      const isEscalated =
        result.sentiment === "ANGRY" || result.priority === "URGENT";

      // Transaction: Ticket AI fields + AuditLog ek saath update honge
      await prisma.$transaction(async (tx) => {
        await tx.ticket.update({
          where: { id: ticketId },
          data: {
            aiStatus: "COMPLETED",
            aiSentiment: result.sentiment,
            aiReasoning: result.reasoning,
            priority: result.priority,
            isEscalated,
            ...(matchedDept ? { departmentId: matchedDept.id } : {}),
          },
        });

        await tx.auditLog.create({
          data: {
            action: "AI_TRIAGED",
            oldValue: ticket.priority,
            newValue: `${result.priority} | ${result.sentiment}${isEscalated ? " | ESCALATED" : ""}`,
            ticketId,
            actorId: ticket.creatorId,
          },
        });
      });

      await job.updateProgress(100);
      logger.info(
        { ticketId, sentiment: result.sentiment, priority: result.priority, isEscalated },
        "✅ AI triage completed"
      );

      // Return value Bull Board ke "returnValue" me dikhega!
      return {
        sentiment: result.sentiment,
        priority: result.priority,
        department: matchedDept?.name ?? ticket.departmentId ?? null,
        isEscalated,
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
  return worker;
}