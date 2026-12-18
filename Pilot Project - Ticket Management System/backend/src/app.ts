import express from "express";
import cors from"cors";
import helmet from "helmet";
import {prisma} from "./config/prisma.js"
import { authenticate } from "./middlewares/auth.middleware.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import { requireRole } from "./middlewares/rbac.middleware.js";
import { bullBoardRouter } from "./queues/bull-board.js";
import { AppError } from "./utils/AppError.js";
import cookieParser from "cookie-parser";
import authRoutes from "./modules/auth/auth.routes.js"
import departmentRoutes from "./modules/departments/department.routes.js";
import ticketRoutes from "./modules/tickets/ticket.routes.js";
import userRoutes from "./modules/users/user.routes.js"
import analyticsRoutes from "./modules/analytics/analytics.routes.js";


const app = express();

app.use(helmet());
app.use(
    cors({
        origin : process.env.FRONTEND_URL ?? "http://localhost:3000",
        credentials : true,
    })
);

app.use(express.json({limit : "1mb"}));
app.use(cookieParser())

app.get("/api/health", async (_req , res , next)=>{
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({success:true , status:"ok", database : "connected"});
    } catch(err){
        next(err)
    }
});

app.use("/api/auth",authRoutes)
app.use("/api/departments", departmentRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/users", userRoutes);
app.use("/api/analytics", analyticsRoutes);

// BullMQ Live Queue Dashboard (Sirf AGENT / SUPERVISOR / ADMIN ke liye)
// Bull Board ke inline UI scripts ke liye sirf is route par CSP relax kiya hai
app.use(
  "/admin/queues",
  helmet({ contentSecurityPolicy: false }),
  authenticate,
  requireRole("AGENT", "SUPERVISOR", "ADMIN"),
  bullBoardRouter
);


//the routes will be mounted here 

// Unknown API routes ke liye clean JSON 404 (HTML ki jagah)
app.use((_req, _res, next) => {
  next(new AppError(404, "Route not found"));
});

app.use(errorHandler);

export default app;