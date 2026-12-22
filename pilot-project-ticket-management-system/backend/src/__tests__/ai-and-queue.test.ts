import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma, mockQueue, mockGenerateContent, mockOAuth } = vi.hoisted(() => ({
  mockPrisma: {
    ticket: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    refreshToken: { create: vi.fn() },
  },
  mockQueue: {
    add: vi.fn(),
    getJob: vi.fn(),
  },
  mockGenerateContent: vi.fn(),
  mockOAuth: {
    generateAuthUrl: vi.fn().mockReturnValue("https://accounts.google.com/o/oauth2/v2/auth"),
    getToken: vi.fn(),
    verifyIdToken: vi.fn(),
  },
}));

vi.mock("../config/prisma.js", () => ({ prisma: mockPrisma }));
vi.mock("../config/redis.js", () => ({ redisConnection: { on: vi.fn() } }));
vi.mock("../config/env.js", () => ({
  env: {
    NODE_ENV: "test",
    PORT: 5000,
    FRONTEND_URL: "http://localhost:3000",
    DATABASE_URL: "postgresql://x",
    REDIS_URL: "redis://localhost:6379",
    JWT_SECRET: "test-access-secret-minimum-32-chars",
    JWT_REFRESH_SECRET: "test-refresh-secret-minimum-32-chars",
    ACCESS_TOKEN_EXPIRES_IN: "15m",
    REFRESH_TOKEN_EXPIRES_IN: "7d",
    GEMINI_API_KEY: "test-gemini-key",
    GOOGLE_CLIENT_ID: "google-id",
    GOOGLE_CLIENT_SECRET: "google-secret",
    GOOGLE_CALLBACK_URL: "http://localhost:5000/api/auth/google/callback",
  },
}));
vi.mock("bullmq", () => ({
  Queue: class MockQueue {
    add = mockQueue.add;
    getJob = mockQueue.getJob;
  },
}));
vi.mock("../modules/ai/gemini.client.js", () => ({
  GEMINI_MODEL: "gemini-2.5-flash",
  geminiClient: { models: { generateContent: mockGenerateContent } },
}));
vi.mock("google-auth-library", () => ({
  OAuth2Client: class MockOAuth2Client {
    generateAuthUrl = mockOAuth.generateAuthUrl;
    getToken = mockOAuth.getToken;
    verifyIdToken = mockOAuth.verifyIdToken;
  },
}));

import {
  draftAgentReply,
  retryTicketTriage,
  summarizeTicket,
  triageTicketWithAI,
} from "../modules/ai/ai.service.js";
import { buildGoogleAuthUrl, googleLoginOrRegister } from "../modules/auth/auth.service.js";
import { listAllUsers, listStaffUsers } from "../modules/users/user.service.js";
import { enqueuePendingTickets, enqueueTicketTriage } from "../queues/ticket.queue.js";

describe("Queue Producer (BullMQ)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enqueues job with jobId=ticketId and forceRetry removes stale job", async () => {
    const removeFn = vi.fn().mockResolvedValue(undefined);
    mockQueue.getJob.mockResolvedValueOnce({ remove: removeFn });
    mockQueue.add.mockResolvedValueOnce({ id: "t1" });

    await enqueueTicketTriage("t1", { forceRetry: true });
    expect(removeFn).toHaveBeenCalledTimes(1);
    expect(mockQueue.add).toHaveBeenCalledWith(
      "triage",
      { ticketId: "t1" },
      expect.objectContaining({ jobId: "t1", attempts: 3 })
    );
  });

  it("marks ticket FAILED when Redis queue.add throws", async () => {
    mockQueue.add.mockRejectedValueOnce(new Error("Redis unreachable"));
    mockPrisma.ticket.update.mockResolvedValueOnce({ id: "t2", aiStatus: "FAILED" });

    await enqueueTicketTriage("t2");
    expect(mockPrisma.ticket.update).toHaveBeenCalledWith({
      where: { id: "t2" },
      data: { aiStatus: "FAILED" },
    });
  });

  it("backfills pending tickets and returns count", async () => {
    mockPrisma.ticket.findMany.mockResolvedValueOnce([{ id: "a" }, { id: "b" }]);
    mockQueue.add.mockResolvedValue({});

    const count = await enqueuePendingTickets();
    expect(count).toBe(2);
    expect(mockQueue.add).toHaveBeenCalledTimes(2);
  });
});

describe("AI Service (Gemini mocked)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("triages ticket with structured JSON validation", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        sentiment: "ANGRY",
        priority: "URGENT",
        departmentName: "Billing & Payments",
        reasoning: "Double charge complaint",
      }),
    });

    const result = await triageTicketWithAI("Double charge", "Refund please", ["Billing & Payments"]);
    expect(result.sentiment).toBe("ANGRY");
    expect(result.priority).toBe("URGENT");
  });

  it("summarizes ticket, drafts reply, blocks draft on CLOSED, and retries triage", async () => {
    mockPrisma.ticket.findUnique.mockResolvedValueOnce({
      id: "t1",
      title: "Bug",
      description: "Crash",
      deletedAt: null,
      comments: [
        { body: "Investigating", isInternal: false, author: { name: "Agent", role: "AGENT" } },
      ],
    });
    mockGenerateContent.mockResolvedValueOnce({ text: "- Bug reported\n- Agent investigating" });
    mockPrisma.ticket.update.mockResolvedValueOnce({});

    const sum = await summarizeTicket("t1");
    expect(sum.aiSummary).toContain("Bug reported");

    mockPrisma.ticket.findUnique.mockResolvedValueOnce({
      id: "t1",
      title: "Bug",
      description: "Crash",
      status: "OPEN",
      deletedAt: null,
      creator: { name: "Customer" },
      comments: [],
    });
    mockGenerateContent.mockResolvedValueOnce({ text: "Hi Customer, we are checking this." });
    mockPrisma.ticket.update.mockResolvedValueOnce({});

    const draft = await draftAgentReply("t1");
    expect(draft.aiSuggestedReply).toContain("Hi Customer");

    mockPrisma.ticket.findUnique.mockResolvedValueOnce({
      id: "t1",
      status: "CLOSED",
      deletedAt: null,
      comments: [],
    });
    await expect(draftAgentReply("t1")).rejects.toThrow(/closed/i);

    mockPrisma.ticket.findUnique.mockResolvedValueOnce({ id: "t1", deletedAt: null });
    mockPrisma.ticket.update.mockResolvedValueOnce({});
    mockQueue.getJob.mockResolvedValueOnce(null);
    mockQueue.add.mockResolvedValueOnce({});

    const retry = await retryTicketTriage("t1");
    expect(retry).toEqual({ aiStatus: "PENDING" });
  });
});

describe("Google OAuth2 Service & User List Queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("builds Google Auth URL and auto-registers a new Google user", async () => {
    expect(buildGoogleAuthUrl("state123")).toContain("accounts.google.com");

    mockOAuth.getToken.mockResolvedValueOnce({ tokens: { id_token: "id-tok" } });
    mockOAuth.verifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({
        sub: "sub-99",
        email: "newgoogle@pilot.com",
        email_verified: true,
        name: "Google User",
        picture: "https://lh3.googleusercontent.com/pic",
      }),
    });
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.create.mockResolvedValueOnce({
      id: "g1",
      name: "Google User",
      email: "newgoogle@pilot.com",
      role: "USER",
      isActive: true,
    });
    mockPrisma.refreshToken.create.mockResolvedValueOnce({ id: "rt1" });

    const res = await googleLoginOrRegister("code-123");
    expect(res.user.email).toBe("newgoogle@pilot.com");
    expect(res.token).toBeTruthy();
    expect(res.refreshToken).toBeTruthy();
  });

  it("links existing LOCAL account to BOTH on Google sign-in", async () => {
    mockOAuth.getToken.mockResolvedValueOnce({ tokens: { id_token: "id-tok" } });
    mockOAuth.verifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({
        sub: "sub-100",
        email: "local@pilot.com",
        email_verified: true,
        name: "Local User",
      }),
    });
    mockPrisma.user.findFirst.mockResolvedValueOnce({
      id: "l1",
      email: "local@pilot.com",
      googleId: null,
      passwordHash: "hashed",
      isActive: true,
      role: "USER",
      avatarUrl: null,
    });
    mockPrisma.user.update.mockResolvedValueOnce({
      id: "l1",
      name: "Local User",
      email: "local@pilot.com",
      role: "USER",
      isActive: true,
    });
    mockPrisma.refreshToken.create.mockResolvedValueOnce({ id: "rt2" });

    const res = await googleLoginOrRegister("code-456");
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ googleId: "sub-100", authProvider: "BOTH" }),
      })
    );
    expect(res.token).toBeTruthy();
  });

  it("lists staff users and all users", async () => {
    mockPrisma.user.findMany.mockResolvedValueOnce([{ id: "u1" }]).mockResolvedValueOnce([{ id: "u2" }]);
    expect(await listStaffUsers()).toEqual([{ id: "u1" }]);
    expect(await listAllUsers()).toEqual([{ id: "u2" }]);
  });
});
