import { Queue } from "bullmq";
import { logger } from "../config/logger.js";
import { redisConnection } from "../config/redis.js";

export const ticketTriageQueue = new Queue("ticket-triage", {
  connection: redisConnection,
});

export async function enqueueTicketTriage(ticketId: string) {
  try {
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
    // Redis down ho toh bhi ticket create fail nahi hona chahiye!
    logger.error({ err, ticketId }, "Failed to enqueue ticket triage job");
  }
}