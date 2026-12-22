import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const IDS = {
  admin: "11111111-1111-4111-8111-111111111111",
  supervisor: "22222222-2222-4222-8222-222222222222",
  agent: "33333333-3333-4333-8333-333333333333",
  user: "44444444-4444-4444-8444-444444444444",
  otherUser: "55555555-5555-4555-8555-555555555555",
  dept: "66666666-6666-4666-8666-666666666666",
  ticket: "77777777-7777-4777-8777-777777777777",
};

const { mockPrisma, mockRedis, mockEnqueue, mockAi } = vi.hoisted(() => {
  const prismaObj = {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    refreshToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    department: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    ticket: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    comment: {
      create: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
      createMany: vi.fn(),
    },
  };
  prismaObj.$transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === "function") return (arg as (tx: typeof prismaObj) => Promise<unknown>)(prismaObj);
    return Promise.all(arg as Promise<unknown>[]);
  });

  return {
    mockPrisma: prismaObj,
    mockRedis: { ping: vi.fn().mockResolvedValue("PONG"), on: vi.fn() },
    mockEnqueue: vi.fn().mockResolvedValue(undefined),
    mockAi: {
      summarizeTicket: vi.fn().mockResolvedValue({ aiSummary: "- Bullet 1\n- Bullet 2" }),
      draftAgentReply: vi.fn().mockResolvedValue({ aiSuggestedReply: "Thanks for reaching out!" }),
      retryTicketTriage: vi.fn().mockResolvedValue({ aiStatus: "PENDING" }),
    },
  };
});

vi.mock("../config/prisma.js", () => ({ prisma: mockPrisma }));
vi.mock("../config/redis.js", () => ({ redisConnection: mockRedis }));
vi.mock("../queues/ticket.queue.js", () => ({
  ticketTriageQueue: {},
  enqueueTicketTriage: mockEnqueue,
  enqueuePendingTickets: vi.fn().mockResolvedValue(0),
}));
vi.mock("../queues/bull-board.js", () => ({
  bullBoardRouter: (_req: unknown, res: { json: (v: unknown) => void }) =>
    res.json({ ok: true }),
}));
vi.mock("../modules/ai/ai.service.js", () => mockAi);

import app from "../app.js";
import { env } from "../config/env.js";

function bearer(userId: string, role: "USER" | "AGENT" | "SUPERVISOR" | "ADMIN") {
  return `Bearer ${jwt.sign({ userId, role }, env.JWT_SECRET, { expiresIn: "15m" })}`;
}

function makeTicket(overrides: Record<string, unknown> = {}) {
  return {
    id: IDS.ticket,
    ticketNumber: 101,
    title: "Checkout 502 error",
    description: "EU customers hitting 502",
    status: "OPEN",
    priority: "HIGH",
    creatorId: IDS.user,
    assigneeId: IDS.agent,
    departmentId: IDS.dept,
    isEscalated: false,
    escalatedToRole: null,
    aiStatus: "COMPLETED",
    aiSentiment: "NEGATIVE",
    aiReasoning: "Urgent outage",
    aiSummary: null,
    aiSuggestedReply: null,
    userDeletedAt: null,
    deletedAt: null,
    createdAt: new Date("2026-12-20T10:00:00.000Z"),
    updatedAt: new Date("2026-12-20T10:00:00.000Z"),
    creator: { id: IDS.user, name: "Customer", email: "user@pilot.com" },
    assignee: { id: IDS.agent, name: "Agent", email: "agent@pilot.com" },
    department: { id: IDS.dept, name: "Billing & Payments" },
    comments: [{ id: "c1", body: "Public reply", isInternal: false, author: { id: IDS.agent, name: "Agent", role: "AGENT" } }],
    auditLogs: [{ id: "a1", action: "TICKET_CREATED", oldValue: null, newValue: "OPEN", actor: { id: IDS.user, name: "Customer", role: "USER" } }],
    ...overrides,
  };
}

describe("PilotDesk API Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return (arg as (tx: typeof mockPrisma) => Promise<unknown>)(mockPrisma);
      return Promise.all(arg as Promise<unknown>[]);
    });
    mockRedis.ping.mockResolvedValue("PONG");
    mockPrisma.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    mockPrisma.refreshToken.create.mockResolvedValue({ id: "rt1" });
    mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.auditLog.create.mockResolvedValue({ id: "a1" });
    mockPrisma.auditLog.createMany.mockResolvedValue({ count: 1 });
  });

  describe("Health, Docs & 404", () => {
    it("returns 200 ok when Postgres and Redis are healthy", async () => {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        status: "ok",
        database: "connected",
        redis: "connected",
      });
    });

    it("returns 200 degraded when Redis fails ping", async () => {
      mockRedis.ping.mockRejectedValueOnce(new Error("Redis down"));
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("degraded");
      expect(res.body.redis).toBe("disconnected");
    });

    it("returns 503 when Postgres query fails", async () => {
      mockPrisma.$queryRaw.mockRejectedValueOnce(new Error("DB down"));
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(503);
      expect(res.body.database).toBe("disconnected");
    });

    it("serves OpenAPI spec, Swagger UI, and JSON 404 for unknown routes", async () => {
      const spec = await request(app).get("/api/docs/openapi.json");
      expect(spec.status).toBe(200);
      expect(spec.body.openapi).toBe("3.0.3");

      const ui = await request(app).get("/api/docs");
      expect(ui.status).toBe(200);
      expect(ui.text).toContain("swagger-ui");

      const notFound = await request(app).get("/api/nonexistent");
      expect(notFound.status).toBe(404);
      expect(notFound.body.success).toBe(false);
    });
  });

  describe("Auth, Password-less Google Guard & Token Rotation", () => {
    it("registers a new user and issues access + refresh tokens", async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockResolvedValueOnce({
        id: IDS.user,
        name: "New User",
        email: "new@pilot.com",
        role: "USER",
        createdAt: new Date(),
      });

      const res = await request(app).post("/api/auth/register").send({
        name: "New User",
        email: "new@pilot.com",
        password: "Password@123",
      });
      expect(res.status).toBe(201);
      expect(res.body.token).toBeTruthy();
      expect(res.body.refreshToken).toBeTruthy();
    });

    it("rejects duplicate email registration with 409", async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: IDS.user });
      const res = await request(app).post("/api/auth/register").send({
        name: "Dup User",
        email: "dup@pilot.com",
        password: "Password@123",
      });
      expect(res.status).toBe(409);
    });

    it("blocks Google-only user from local password login with 400", async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: IDS.user,
        email: "google@pilot.com",
        passwordHash: null,
        authProvider: "GOOGLE",
        isActive: true,
        role: "USER",
      });

      const res = await request(app).post("/api/auth/login").send({
        email: "google@pilot.com",
        password: "Password@123",
      });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain("Google Sign-In");
    });

    it("logs in a local user and rotates refresh token", async () => {
      const hash = await bcrypt.hash("Password@123", 10);
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: IDS.user,
        name: "Local User",
        email: "user@pilot.com",
        passwordHash: hash,
        authProvider: "LOCAL",
        isActive: true,
        role: "USER",
      });

      const loginRes = await request(app).post("/api/auth/login").send({
        email: "user@pilot.com",
        password: "Password@123",
      });
      expect(loginRes.status).toBe(200);
      const rawRefresh = loginRes.body.refreshToken as string;

      mockPrisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: "rt-old",
        tokenHash: crypto.createHash("sha256").update(rawRefresh).digest("hex"),
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        user: { id: IDS.user, role: "USER", isActive: true },
      });
      mockPrisma.refreshToken.update.mockResolvedValueOnce({ id: "rt-old" });

      const refreshRes = await request(app)
        .post("/api/auth/refresh")
        .send({ refreshToken: rawRefresh });
      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.token).toBeTruthy();
      expect(refreshRes.body.refreshToken).not.toBe(rawRefresh);

      // Replay of an already-revoked refresh token triggers full session revocation
      mockPrisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: "rt-old",
        tokenHash: crypto.createHash("sha256").update(rawRefresh).digest("hex"),
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
        user: { id: IDS.user, role: "USER", isActive: true },
      });
      const replayRes = await request(app)
        .post("/api/auth/refresh")
        .send({ refreshToken: rawRefresh });
      expect(replayRes.status).toBe(401);
      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: IDS.user, revokedAt: null } })
      );
    });

    it("returns hasPassword flag on /auth/me without leaking passwordHash", async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: IDS.user,
        name: "Google User",
        email: "g@pilot.com",
        role: "USER",
        isActive: true,
        authProvider: "GOOGLE",
        avatarUrl: null,
        passwordHash: null,
        createdAt: new Date(),
      });

      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", bearer(IDS.user, "USER"));
      expect(res.status).toBe(200);
      expect(res.body.user.hasPassword).toBe(false);
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it("allows Google-only user to set password and updates authProvider to BOTH", async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: IDS.user,
        passwordHash: null,
        googleId: "google-sub-123",
      });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: IDS.user,
        name: "G User",
        email: "g@pilot.com",
        role: "USER",
        isActive: true,
        authProvider: "BOTH",
        avatarUrl: null,
        createdAt: new Date(),
      });

      const res = await request(app)
        .post("/api/auth/password")
        .set("Authorization", bearer(IDS.user, "USER"))
        .send({ newPassword: "NewPassword@123" });
      expect(res.status).toBe(200);
      expect(res.body.user.authProvider).toBe("BOTH");
      expect(res.body.user.hasPassword).toBe(true);
    });

    it("exchanges a valid 60s OAuth exchange code and rejects invalid tokens", async () => {
      const validCode = jwt.sign(
        { userId: IDS.user, role: "USER", type: "oauth_exchange" },
        env.JWT_SECRET,
        { expiresIn: "60s" }
      );
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: IDS.user,
        name: "G User",
        email: "g@pilot.com",
        role: "USER",
        isActive: true,
      });

      const okRes = await request(app).post("/api/auth/oauth/exchange").send({ code: validCode });
      expect(okRes.status).toBe(200);
      expect(okRes.body.token).toBeTruthy();

      const badCode = jwt.sign({ userId: IDS.user, role: "USER", type: "wrong" }, env.JWT_SECRET);
      const badRes = await request(app).post("/api/auth/oauth/exchange").send({ code: badCode });
      expect(badRes.status).toBe(401);
    });

    it("updates profile name and logs out cleanly", async () => {
      mockPrisma.user.update.mockResolvedValueOnce({
        id: IDS.user,
        name: "Updated Name",
        email: "user@pilot.com",
        role: "USER",
        isActive: true,
        authProvider: "LOCAL",
        avatarUrl: null,
        passwordHash: "hash",
        createdAt: new Date(),
      });

      const prof = await request(app)
        .patch("/api/auth/profile")
        .set("Authorization", bearer(IDS.user, "USER"))
        .send({ name: "Updated Name" });
      expect(prof.status).toBe(200);
      expect(prof.body.user.hasPassword).toBe(true);

      const out = await request(app)
        .post("/api/auth/logout")
        .send({ refreshToken: "some-refresh-token" });
      expect(out.status).toBe(200);
      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledTimes(1);
    });
  });

  describe("Tickets, Escalation Locks, Closed Locks & Soft Delete", () => {
    it("masks escalation & audit logs for USER on detail and list endpoints", async () => {
      const escalatedTicket = makeTicket({ isEscalated: true, escalatedToRole: "SUPERVISOR" });
      mockPrisma.ticket.findUnique
        .mockResolvedValueOnce(escalatedTicket)
        .mockResolvedValueOnce(escalatedTicket);

      const detail = await request(app)
        .get(`/api/tickets/${IDS.ticket}`)
        .set("Authorization", bearer(IDS.user, "USER"));
      expect(detail.status).toBe(200);
      expect(detail.body.ticket.isEscalated).toBe(false);
      expect(detail.body.ticket.escalatedToRole).toBeNull();
      expect(detail.body.ticket.auditLogs).toEqual([]);

      mockPrisma.ticket.findMany.mockResolvedValueOnce([escalatedTicket]);
      mockPrisma.ticket.count.mockResolvedValueOnce(1);
      mockPrisma.ticket.findFirst.mockResolvedValueOnce({ createdAt: new Date() });

      const list = await request(app)
        .get("/api/tickets?unassigned=true&departmentId=NONE&isEscalated=true&aiSentiment=NEGATIVE")
        .set("Authorization", bearer(IDS.user, "USER"));
      expect(list.status).toBe(200);
      expect(list.body.tickets[0].isEscalated).toBe(false);
      expect(list.body.tickets[0].escalatedToRole).toBeNull();
    });

    it("creates ticket with forced MEDIUM priority for USER and queues BullMQ job", async () => {
      mockPrisma.ticket.create.mockResolvedValueOnce(makeTicket({ priority: "MEDIUM" }));

      const res = await request(app)
        .post("/api/tickets")
        .set("Authorization", bearer(IDS.user, "USER"))
        .send({ title: "Payment issue", description: "Charged twice on card", priority: "URGENT" });
      expect(res.status).toBe(201);
      expect(mockPrisma.ticket.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ priority: "MEDIUM" }),
        })
      );
      expect(mockEnqueue).toHaveBeenCalledWith(IDS.ticket);
    });

    it("blocks AGENT update, comment, close, and delete when escalated to SUPERVISOR", async () => {
      const locked = makeTicket({ isEscalated: true, escalatedToRole: "SUPERVISOR" });
      mockPrisma.ticket.findUnique.mockResolvedValue(locked);

      const upd = await request(app)
        .patch(`/api/tickets/${IDS.ticket}`)
        .set("Authorization", bearer(IDS.agent, "AGENT"))
        .send({ status: "RESOLVED" });
      expect(upd.status).toBe(403);

      const cmt = await request(app)
        .post(`/api/tickets/${IDS.ticket}/comments`)
        .set("Authorization", bearer(IDS.agent, "AGENT"))
        .send({ body: "Trying to comment", isInternal: false });
      expect(cmt.status).toBe(403);

      const cls = await request(app)
        .post(`/api/tickets/${IDS.ticket}/close`)
        .set("Authorization", bearer(IDS.agent, "AGENT"));
      expect(cls.status).toBe(403);

      const del = await request(app)
        .delete(`/api/tickets/${IDS.ticket}`)
        .set("Authorization", bearer(IDS.agent, "AGENT"));
      expect(del.status).toBe(403);
    });

    it("de-escalates ticket when SUPERVISOR reassigns it back to an AGENT", async () => {
      const escalated = makeTicket({ isEscalated: true, escalatedToRole: "SUPERVISOR", assigneeId: null });
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(escalated);
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: IDS.agent, role: "AGENT", isActive: true });
      mockPrisma.ticket.update.mockResolvedValueOnce({ ...escalated, assigneeId: IDS.agent, isEscalated: false, escalatedToRole: null });

      const res = await request(app)
        .patch(`/api/tickets/${IDS.ticket}`)
        .set("Authorization", bearer(IDS.supervisor, "SUPERVISOR"))
        .send({ assigneeId: IDS.agent });
      expect(res.status).toBe(200);
      expect(mockPrisma.ticket.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isEscalated: false, escalatedToRole: null }),
        })
      );
    });

    it("escalates AGENT -> SUPERVISOR and rejects USER escalation", async () => {
      const ticket = makeTicket();
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(ticket);
      mockPrisma.ticket.update.mockResolvedValueOnce({ ...ticket, isEscalated: true, escalatedToRole: "SUPERVISOR" });
      mockPrisma.user.findMany.mockResolvedValueOnce([{ email: "sup@pilot.com", name: "Sup" }]);

      const okRes = await request(app)
        .post(`/api/tickets/${IDS.ticket}/escalate`)
        .set("Authorization", bearer(IDS.agent, "AGENT"));
      expect(okRes.status).toBe(200);

      const denied = await request(app)
        .post(`/api/tickets/${IDS.ticket}/escalate`)
        .set("Authorization", bearer(IDS.user, "USER"));
      expect(denied.status).toBe(403);
    });

    it("blocks updates & replies on CLOSED tickets and allows creator to close", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicket({ status: "CLOSED" }));
      const upd = await request(app)
        .patch(`/api/tickets/${IDS.ticket}`)
        .set("Authorization", bearer(IDS.admin, "ADMIN"))
        .send({ priority: "LOW" });
      expect(upd.status).toBe(400);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicket({ status: "CLOSED" }));
      const cmt = await request(app)
        .post(`/api/tickets/${IDS.ticket}/comments`)
        .set("Authorization", bearer(IDS.user, "USER"))
        .send({ body: "Late reply" });
      expect(cmt.status).toBe(400);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicket({ status: "OPEN" }));
      mockPrisma.ticket.update.mockResolvedValueOnce(makeTicket({ status: "CLOSED" }));
      const cls = await request(app)
        .post(`/api/tickets/${IDS.ticket}/close`)
        .set("Authorization", bearer(IDS.user, "USER"));
      expect(cls.status).toBe(200);
    });

    it("handles role-scoped soft delete (USER vs ADMIN) and internal note guard", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicket());
      mockPrisma.ticket.update.mockResolvedValueOnce(makeTicket({ userDeletedAt: new Date() }));
      const userDel = await request(app)
        .delete(`/api/tickets/${IDS.ticket}`)
        .set("Authorization", bearer(IDS.user, "USER"));
      expect(userDel.status).toBe(200);
      expect(userDel.body.scope).toBe("USER");

      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicket());
      mockPrisma.ticket.update.mockResolvedValueOnce(makeTicket({ deletedAt: new Date() }));
      const adminDel = await request(app)
        .delete(`/api/tickets/${IDS.ticket}`)
        .set("Authorization", bearer(IDS.admin, "ADMIN"));
      expect(adminDel.status).toBe(200);
      expect(adminDel.body.scope).toBe("GLOBAL");

      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicket());
      const intNote = await request(app)
        .post(`/api/tickets/${IDS.ticket}/comments`)
        .set("Authorization", bearer(IDS.user, "USER"))
        .send({ body: "Secret", isInternal: true });
      expect(intNote.status).toBe(403);
    });

    it("wires AI summarize, draft-reply, and retry endpoints for staff only", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValue(makeTicket());

      const sum = await request(app)
        .post(`/api/tickets/${IDS.ticket}/ai/summarize`)
        .set("Authorization", bearer(IDS.agent, "AGENT"));
      expect(sum.status).toBe(200);

      const draft = await request(app)
        .post(`/api/tickets/${IDS.ticket}/ai/draft-reply`)
        .set("Authorization", bearer(IDS.agent, "AGENT"));
      expect(draft.status).toBe(200);

      const retry = await request(app)
        .post(`/api/tickets/${IDS.ticket}/ai/retry`)
        .set("Authorization", bearer(IDS.agent, "AGENT"));
      expect(retry.status).toBe(200);

      const denied = await request(app)
        .post(`/api/tickets/${IDS.ticket}/ai/retry`)
        .set("Authorization", bearer(IDS.user, "USER"));
      expect(denied.status).toBe(403);
    });
  });

  describe("Departments, Users RBAC & Analytics", () => {
    it("supports department CRUD for SUPERVISOR/ADMIN and blocks USER", async () => {
      mockPrisma.department.findMany.mockResolvedValueOnce([{ id: IDS.dept, name: "Billing", description: null }]);
      const list = await request(app).get("/api/departments").set("Authorization", bearer(IDS.user, "USER"));
      expect(list.status).toBe(200);

      const denied = await request(app)
        .post("/api/departments")
        .set("Authorization", bearer(IDS.user, "USER"))
        .send({ name: "Legal" });
      expect(denied.status).toBe(403);

      mockPrisma.department.findUnique.mockResolvedValueOnce(null);
      mockPrisma.department.create.mockResolvedValueOnce({ id: IDS.dept, name: "Legal", description: null });
      const created = await request(app)
        .post("/api/departments")
        .set("Authorization", bearer(IDS.supervisor, "SUPERVISOR"))
        .send({ name: "Legal" });
      expect(created.status).toBe(201);

      mockPrisma.department.findUnique.mockResolvedValueOnce({ id: IDS.dept, name: "Legal" });
      mockPrisma.department.update.mockResolvedValueOnce({ id: IDS.dept, name: "Legal Ops", description: null });
      const updated = await request(app)
        .patch(`/api/departments/${IDS.dept}`)
        .set("Authorization", bearer(IDS.admin, "ADMIN"))
        .send({ name: "Legal Ops" });
      expect(updated.status).toBe(200);

      mockPrisma.department.findUnique.mockResolvedValueOnce({ id: IDS.dept, name: "Legal Ops" });
      mockPrisma.department.delete.mockResolvedValueOnce({ id: IDS.dept });
      const deleted = await request(app)
        .delete(`/api/departments/${IDS.dept}`)
        .set("Authorization", bearer(IDS.admin, "ADMIN"));
      expect(deleted.status).toBe(200);
    });

    it("enforces Supervisor RBAC guards on user management", async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: IDS.admin, role: "ADMIN" });
      const cantEditAdmin = await request(app)
        .patch(`/api/users/${IDS.admin}`)
        .set("Authorization", bearer(IDS.supervisor, "SUPERVISOR"))
        .send({ isActive: false });
      expect(cantEditAdmin.status).toBe(403);

      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: IDS.user, role: "USER" });
      const cantPromote = await request(app)
        .patch(`/api/users/${IDS.user}`)
        .set("Authorization", bearer(IDS.supervisor, "SUPERVISOR"))
        .send({ role: "SUPERVISOR" });
      expect(cantPromote.status).toBe(403);

      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: IDS.user, role: "USER" });
      mockPrisma.user.update.mockResolvedValueOnce({ id: IDS.user, role: "AGENT", isActive: true });
      const canPromoteAgent = await request(app)
        .patch(`/api/users/${IDS.user}`)
        .set("Authorization", bearer(IDS.supervisor, "SUPERVISOR"))
        .send({ role: "AGENT" });
      expect(canPromoteAgent.status).toBe(200);

      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: IDS.admin, role: "ADMIN" });
      const cantSelfDeactivate = await request(app)
        .patch(`/api/users/${IDS.admin}`)
        .set("Authorization", bearer(IDS.admin, "ADMIN"))
        .send({ isActive: false });
      expect(cantSelfDeactivate.status).toBe(400);
    });

    it("returns analytics overview with unassigned KPI and blocks AGENT/USER", async () => {
      const denied = await request(app)
        .get("/api/analytics/overview?range=30d")
        .set("Authorization", bearer(IDS.agent, "AGENT"));
      expect(denied.status).toBe(403);

      mockPrisma.ticket.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(3);
      mockPrisma.ticket.groupBy
        .mockResolvedValueOnce([
          { status: "OPEN", _count: { _all: 6 } },
          { status: "RESOLVED", _count: { _all: 4 } },
        ])
        .mockResolvedValueOnce([{ priority: "HIGH", _count: { _all: 10 } }])
        .mockResolvedValueOnce([{ aiSentiment: "NEGATIVE", _count: { _all: 5 } }])
        .mockResolvedValueOnce([{ departmentId: IDS.dept, _count: { _all: 10 } }]);
      mockPrisma.department.findMany.mockResolvedValueOnce([{ id: IDS.dept, name: "Billing" }]);
      mockPrisma.ticket.findMany.mockResolvedValueOnce([
        { createdAt: new Date("2026-12-20T10:00:00.000Z"), status: "RESOLVED" },
      ]);
      mockPrisma.user.findMany.mockResolvedValueOnce([
        {
          id: IDS.agent,
          name: "Agent",
          role: "AGENT",
          department: { name: "Billing" },
          assignedTickets: [{ status: "RESOLVED" }],
        },
      ]);

      const res = await request(app)
        .get("/api/analytics/overview?range=30d")
        .set("Authorization", bearer(IDS.admin, "ADMIN"));
      expect(res.status).toBe(200);
      expect(res.body.kpis).toEqual({
        total: 10,
        active: 6,
        resolved: 4,
        escalated: 2,
        unassigned: 3,
      });
      expect(res.body.byDepartment[0].departmentId).toBe(IDS.dept);
    });
  });
});
