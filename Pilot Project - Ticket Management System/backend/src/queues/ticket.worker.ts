import { Worker } from "bullmq";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { redisConnection } from "../config/redis.js";
import { triageTicketWithAI } from "../modules/ai/ai.service.js";

interface TriageJobData {
  ticketId: string;
}

export function startTicketWorker(){
    const worker = new Worker<TriageJobData>(
        "ticket-triage",
        async(job) => {
            const {ticketId} = job.data
            logger.info({ ticketId, jobId: job.id }, "🤖 Starting AI triage job");
        }
    )
}