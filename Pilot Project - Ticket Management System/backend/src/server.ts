import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { redisConnection } from "./config/redis.js";
import { ticketTriageQueue } from "./queues/ticket.queue.js";
import { startTicketWorker } from "./queues/ticket.worker.js";

const worker = startTicketWorker();

const server = app.listen(env.PORT, () => {
  logger.info(`🚀 Backend running at http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  logger.info(`${signal} received. Closing server...`);
  server.close(async () => {
    await worker.close();
    await ticketTriageQueue.close();
    await redisConnection.quit();
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));