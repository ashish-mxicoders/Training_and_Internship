import { Queue } from "bullmq";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { redisConnection } from "../config/redis.js";

export const ticketTriageQueue = new Queue("ticket-triage", {
  connection: redisConnection,
});

export async function enqueueTicketTriage(
  ticketId: string,
  options?: { forceRetry?: boolean }
) {
  try {
    if (options?.forceRetry) {
      const existingJob = await ticketTriageQueue.getJob(ticketId);
      if (existingJob) {
        await existingJob.remove().catch(() => {});
      }
    }

    await ticketTriageQueue.add(
      "triage",
      { ticketId },
      {
        jobId: ticketId, // Unique Redis key per ticket (bull:ticket-triage:<ticketId>) - prevents duplicate jobs
        attempts: 3, // Gemini API temporary fail ho toh 3 baar retry karega
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      }
    );
  } catch (err) {
    // Redis down ho toh bhi ticket create fail nahi hona chahiye — FAILED mark kar do taaki UI loop na kare
    logger.error({ err, ticketId }, "Failed to enqueue ticket triage job");
    await prisma.ticket
      .update({
        where: { id: ticketId },
        data: { aiStatus: "FAILED" },
      })
      .catch(() => {});
  }
}

// Worker startup par sabhi purane/seeded PENDING tickets ko queue me push karega
export async function enqueuePendingTickets() {
  try {
    const pendingTickets = await prisma.ticket.findMany({
      where: { aiStatus: "PENDING", deletedAt: null },
      select: { id: true },
    });

    if (pendingTickets.length === 0) return 0;

    logger.info(
      { count: pendingTickets.length },
      "📥 Enqueuing existing PENDING tickets for AI triage"
    );

    for (const t of pendingTickets) {
      await enqueueTicketTriage(t.id);
    }

    return pendingTickets.length;
  } catch (err) {
    logger.error({ err }, "Failed to backfill pending AI triage tickets");
    return 0;
  }
}
