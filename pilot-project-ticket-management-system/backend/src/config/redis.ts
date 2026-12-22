import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

// BullMQ Queue aur Worker dono is shared Redis connection config ko use karenge
// Production me `rediss://` (TLS — Upstash / Render Redis) automatically supported hai
const useTls = env.REDIS_URL.startsWith("rediss://");

export const redisConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  ...(useTls ? { tls: {} } : {}),
});

redisConnection.on("error", (err) => {
  logger.error({ err }, "Redis connection error");
});
