# PilotDesk — AI-Augmented Ticket Management System

Production-ready, full-stack support ticket platform built with **Next.js 16 (BFF + App Router)**, **Express 5**, **PostgreSQL + Prisma 7**, **Redis + BullMQ**, **Gemini AI**, **Google OAuth2**, and **n8n Automation**.

---

## System Architecture

```mermaid
flowchart LR
  Browser["Browser / Mobile"] -->|"SSR + Server Actions (HttpOnly Cookies)"| NextJS["Next.js 16 Frontend & Proxy (:3000)"]
  NextJS -->|"Bearer JWT (API_INTERNAL_URL)"| Express["Express 5 REST API (:5000)"]
  Express --> Postgres["PostgreSQL 16 (NeonDB / Docker)"]
  Express -->|"Enqueue Triage Job"| Redis["Redis 7 (BullMQ)"]
  Express -->|"Non-blocking POST Webhook"| n8n["n8n Automation (:5678)"]
  n8n -->|"Gmail SMTP / HTML Templates"| Email["Customer / Supervisor / Admin Inbox"]
  Express --- Worker["BullMQ Worker + 48h Auto-Close"]
  Worker --> Redis
  Worker -->|"Structured JSON Triage"| Gemini["Gemini AI API"]
  Worker --> Postgres
```

---

## Database ERD

```mermaid
erDiagram
  Department ||--o{ User : "has staff"
  Department ||--o{ Ticket : "handles"
  User ||--o{ Ticket : "creates (TicketCreator)"
  User ||--o{ Ticket : "assigned (TicketAssignee)"
  User ||--o{ RefreshToken : "owns"
  User ||--o{ Comment : "authors"
  User ||--o{ AuditLog : "acts"
  Ticket ||--o{ Comment : "contains"
  Ticket ||--o{ AuditLog : "tracks"
```

---

## Key Features
- **Auth & Security:** Email/password + **Google OAuth2** (cross-domain safe 60s exchange callback), rotating **Access (`15m`) + DB-hashed Refresh (`7d`)** tokens, password-less login guard, Account Settings (`/settings` — update name & set/change password), `helmet`, `cors`, `express-rate-limit`, Zod validation, and Prisma error mapping.
- **Role-Based Access Control (RBAC):** `USER`, `AGENT`, `SUPERVISOR`, `ADMIN` with strict server-side isolation (`USER` cannot view internal notes, audit logs, priority, assignee, or escalation badges).
- **Ticket Lifecycle:** List + Kanban Board views, advanced search & drill-down filters, role-based manual escalation (`AGENT → SUPERVISOR → ADMIN`) with strict ownership locking & auto-de-escalation on reassign, Yes/No `Close Ticket` modal locking `CLOSED` tickets, and role-scoped soft delete (`userDeletedAt` vs `deletedAt`).
- **Gemini AI + BullMQ:** Asynchronous background triage (`sentiment`, `priority`, `department`, `reasoning`), least-busy active `AGENT` auto-assignment, startup backfill of `PENDING` tickets, manual `"Retry AI Triage"`, on-demand formatted thread summary, draft replies, hourly 48h stale `RESOLVED` auto-close, and live Bull Board at `/admin/queues`.
- **Analytics & Admin:** `/analytics` dashboard with KPI cards (`Total`, `Active`, `Resolved & Closed`, `Escalated`, `Unassigned`), Recharts visualizations, Agent Workload table, and clickable drill-downs to `/tickets?...`. `/admin` provides Departments CRUD and Users & Roles management with Supervisor RBAC guards.
- **n8n Email Automation:** Non-blocking webhook emitter for `ticket.created`, `ticket.resolved`, `ticket.closed`, `ticket.auto_closed`, and `ticket.escalated` (dynamic target role `notifyEmails`).
- **API Documentation:** Interactive OpenAPI / Swagger UI at `/api/docs` (`/api/docs/openapi.json`).

---

## Local Setup

1. **Start Infrastructure (PostgreSQL, Redis, n8n):**
   ```powershell
   docker compose up -d
   ```
2. **Backend Setup (`backend/`):**
   ```powershell
   copy .env.example .env
   npm install
   npx prisma migrate dev
   npx prisma generate
   npx tsx prisma/seed.ts --reset
   npm run dev
   ```
3. **Frontend Setup (`frontend/`):**
   ```powershell
   copy .env.example .env.local
   npm install
   npm run dev
   ```
4. **Demo Credentials (Password: `Password@123`):**
   - **Admin:** `admin@pilot.com`
   - **Supervisor:** `supervisor@pilot.com`
   - **Agent:** `agent@pilot.com`
   - **Customer:** `user@pilot.com`

---

## Testing, Linting & Load Testing

```powershell
# Backend unit + integration tests + coverage
cd backend
npm test
npm run test:coverage
npx tsc --noEmit
npm run build

# Frontend checks + production build
cd frontend
npx tsc --noEmit
npm run lint
npm run build

# Cypress E2E (install Cypress first: npm i -D cypress)
npx cypress run

# Load Testing (disable GEMINI_API_KEY & N8N_WEBHOOK_URL first!)
k6 run load-tests/pilotdesk-k6.js
```

---

## Production Deployment (NeonDB + Render + Vercel)

1. **NeonDB (PostgreSQL):** Create project → copy pooled/direct SSL `DATABASE_URL` (`?sslmode=require`).
2. **Redis (Render Key Value / Upstash):** Provision Redis → copy `REDIS_URL` (`rediss://...` TLS supported automatically).
3. **Render (Express Backend + BullMQ Worker):**
   - Create **Web Service** pointing to repo, **Root Directory:** `Pilot Project - Ticket Management System/backend`
   - **Build Command:** `npm ci && npx prisma generate && npm run build`
   - **Start Command:** `npx prisma migrate deploy && node dist/server.js`
   - **Health Check Path:** `/api/health`
   - Set all env vars from `backend/.env.example` (use strong 32+ char `JWT_SECRET` & `JWT_REFRESH_SECRET`, live `FRONTEND_URL`, and live `GOOGLE_CALLBACK_URL=https://<your-render-app>.onrender.com/api/auth/google/callback`).
4. **Vercel (Next.js Frontend):**
   - Import repo, **Root Directory:** `Pilot Project - Ticket Management System/frontend`
   - Set `API_INTERNAL_URL=https://<your-render-app>.onrender.com/api` and `NEXT_PUBLIC_API_URL=https://<your-render-app>.onrender.com/api`
   - Deploy and copy the live Vercel URL into Render's `FRONTEND_URL`.
5. **Google Cloud Console:**
   - Authorized JavaScript origins: `https://<your-vercel-app>.vercel.app`
   - Authorized redirect URIs: `https://<your-render-app>.onrender.com/api/auth/google/callback`
6. **Optional n8n Cloud/Render:**
   - Export local workflow JSON (`⋮ → Download`) into `n8n/workflows/pilotdesk-notifications.json`, import into hosted n8n, add Gmail SMTP credential, Publish, and set `N8N_WEBHOOK_URL` on Render.
