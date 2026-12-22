import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { redisConnection } from "./config/redis.js";
import { openApiSpec, swaggerUiHtml } from "./config/swagger.js";
import { authenticate } from "./middlewares/auth.middleware.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import { requireRole } from "./middlewares/rbac.middleware.js";
import analyticsRoutes from "./modules/analytics/analytics.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import departmentRoutes from "./modules/departments/department.routes.js";
import ticketRoutes from "./modules/tickets/ticket.routes.js";
import userRoutes from "./modules/users/user.routes.js";
import { bullBoardRouter } from "./queues/bull-board.js";
import { AppError } from "./utils/AppError.js";

const app = express();

// Trust first reverse proxy (Render / Railway / Vercel) so express-rate-limit uses real client IP
app.set("trust proxy", 1);

const allowedOrigins = env.FRONTEND_URL.split(",").map((o) => o.trim()).filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Health check: PostgreSQL (mandatory) + Redis (non-fatal degraded status)
app.get("/api/health", async (_req, res) => {
  let database = "disconnected";
  let redis = "disconnected";

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "connected";
  } catch {
    res.status(503).json({
      success: false,
      status: "error",
      database,
      redis,
    });
    return;
  }

  try {
    const pong = await Promise.race([
      redisConnection.ping(),
      new Promise<string>((_, reject) =>
        setTimeout(() => reject(new Error("Redis ping timeout")), 1500)
      ),
    ]);
    if (pong === "PONG") redis = "connected";
  } catch {
    redis = "disconnected";
  }

  res.status(200).json({
    success: true,
    status: redis === "connected" ? "ok" : "degraded",
    database,
    redis,
  });
});

// OpenAPI / Swagger Documentation
app.get("/api/docs/openapi.json", (_req, res) => {
  res.json(openApiSpec);
});
app.get("/api/docs", helmet({ contentSecurityPolicy: false }), (_req, res) => {
  res.type("html").send(swaggerUiHtml);
});

app.use("/api/auth", authRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/users", userRoutes);
app.use("/api/analytics", analyticsRoutes);

// BullMQ Live Queue Dashboard (Sirf AGENT / SUPERVISOR / ADMIN ke liye)
app.use(
  "/admin/queues",
  helmet({ contentSecurityPolicy: false }),
  authenticate,
  requireRole("AGENT", "SUPERVISOR", "ADMIN"),
  bullBoardRouter
);

// Unknown API routes ke liye clean JSON 404 (HTML ki jagah)
app.use((_req, _res, next) => {
  next(new AppError(404, "Route not found"));
});

app.use(errorHandler);

export default app;
