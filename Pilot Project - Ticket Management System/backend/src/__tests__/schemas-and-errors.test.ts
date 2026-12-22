import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { errorHandler } from "../middlewares/error.middleware.js";
import { requireRole } from "../middlewares/rbac.middleware.js";
import { analyticsQuerySchema } from "../modules/analytics/analytics.schema.js";
import {
  loginSchema,
  registerSchema,
  updatePasswordSchema,
  updateProfileSchema,
} from "../modules/auth/auth.schema.js";
import { createCommentSchema } from "../modules/comments/comment.schema.js";
import {
  createDepartmentSchema,
  departmentIdParamSchema,
  updateDepartmentSchema,
} from "../modules/departments/department.schema.js";
import {
  createTicketSchema,
  listTicketsQuerySchema,
  ticketIdParamSchema,
  updateTicketSchema,
} from "../modules/tickets/ticket.schema.js";
import {
  assertNotLockedByEscalation,
  isTicketLockedByEscalation,
} from "../modules/tickets/ticket.service.js";
import { updateUserAdminSchema, userIdParamSchema } from "../modules/users/user.schema.js";
import { AppError } from "../utils/AppError.js";
import { emitWebhookEvent } from "../utils/webhook.js";

function createMockRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as unknown as Response & { statusCode: number; body: Record<string, unknown> };
}

describe("Escalation Lock Matrix", () => {
  it("never locks when ticket is not escalated", () => {
    expect(isTicketLockedByEscalation(null, "USER")).toBe(false);
    expect(isTicketLockedByEscalation(null, "AGENT")).toBe(false);
    expect(isTicketLockedByEscalation(null, "SUPERVISOR")).toBe(false);
    expect(isTicketLockedByEscalation(null, "ADMIN")).toBe(false);
  });

  it("locks AGENT when escalated to SUPERVISOR or ADMIN", () => {
    expect(isTicketLockedByEscalation("SUPERVISOR", "AGENT")).toBe(true);
    expect(isTicketLockedByEscalation("ADMIN", "AGENT")).toBe(true);
    expect(() =>
      assertNotLockedByEscalation({ escalatedToRole: "SUPERVISOR" }, "AGENT")
    ).toThrowError(AppError);
  });

  it("locks SUPERVISOR only when escalated to ADMIN", () => {
    expect(isTicketLockedByEscalation("SUPERVISOR", "SUPERVISOR")).toBe(false);
    expect(isTicketLockedByEscalation("ADMIN", "SUPERVISOR")).toBe(true);
    expect(() =>
      assertNotLockedByEscalation({ escalatedToRole: "SUPERVISOR" }, "SUPERVISOR")
    ).not.toThrow();
    expect(() =>
      assertNotLockedByEscalation({ escalatedToRole: "ADMIN" }, "SUPERVISOR")
    ).toThrowError(/SUPERVISOR|ADMIN/);
  });

  it("never locks ADMIN or USER", () => {
    expect(isTicketLockedByEscalation("SUPERVISOR", "ADMIN")).toBe(false);
    expect(isTicketLockedByEscalation("ADMIN", "ADMIN")).toBe(false);
    expect(isTicketLockedByEscalation("ADMIN", "USER")).toBe(false);
  });
});

describe("Zod Validation Schemas", () => {
  it("validates auth schemas", () => {
    expect(
      registerSchema.parse({
        name: "  Ashish  ",
        email: "  TEST@Pilot.com ",
        password: "Password@123",
      })
    ).toEqual({
      name: "Ashish",
      email: "test@pilot.com",
      password: "Password@123",
    });

    expect(() =>
      registerSchema.parse({ name: "A", email: "bad", password: "123" })
    ).toThrow(ZodError);
    expect(loginSchema.safeParse({ email: "a@b.com", password: "x" }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ name: "Ashish Nagar" }).success).toBe(true);
    expect(updatePasswordSchema.safeParse({ newPassword: "Password@123" }).success).toBe(true);
    expect(updatePasswordSchema.safeParse({ newPassword: "short" }).success).toBe(false);
  });

  it("validates ticket, comment, department, user & analytics schemas", () => {
    const validUuid = "11111111-1111-4111-8111-111111111111";

    expect(
      createTicketSchema.safeParse({ title: "Login broken", description: "Cannot login on Chrome" })
        .success
    ).toBe(true);
    expect(updateTicketSchema.safeParse({ status: "RESOLVED" }).success).toBe(true);
    expect(
      listTicketsQuerySchema.parse({ page: "2", limit: "10", departmentId: "NONE", unassigned: "true" })
    ).toMatchObject({ page: 2, limit: 10, departmentId: "NONE", unassigned: "true" });
    expect(ticketIdParamSchema.safeParse({ id: validUuid }).success).toBe(true);
    expect(ticketIdParamSchema.safeParse({ id: "not-a-uuid" }).success).toBe(false);

    expect(createCommentSchema.safeParse({ body: "Checking now", isInternal: true }).success).toBe(true);

    expect(createDepartmentSchema.safeParse({ name: "Billing" }).success).toBe(true);
    expect(updateDepartmentSchema.safeParse({}).success).toBe(false);
    expect(departmentIdParamSchema.safeParse({ id: validUuid }).success).toBe(true);

    expect(updateUserAdminSchema.safeParse({}).success).toBe(false);
    expect(updateUserAdminSchema.safeParse({ role: "AGENT", isActive: true }).success).toBe(true);
    expect(userIdParamSchema.safeParse({ id: validUuid }).success).toBe(true);

    expect(analyticsQuerySchema.parse({}).range).toBe("30d");
    expect(analyticsQuerySchema.parse({ range: "7d" }).range).toBe("7d");
  });
});

describe("RBAC Middleware", () => {
  it("allows matching role and throws 403 otherwise", () => {
    const guard = requireRole("SUPERVISOR", "ADMIN");
    const next = vi.fn() as unknown as NextFunction;

    guard({ user: { userId: "u1", role: "ADMIN" } } as Request, {} as Response, next);
    expect(next).toHaveBeenCalledTimes(1);

    expect(() =>
      guard({ user: { userId: "u2", role: "USER" } } as Request, {} as Response, next)
    ).toThrowError(AppError);

    expect(() => guard({} as Request, {} as Response, next)).toThrowError(AppError);
  });
});

describe("Error Handler Middleware", () => {
  it("maps AppError, ZodError, Prisma codes, and generic errors", () => {
    const next = vi.fn() as unknown as NextFunction;

    const r1 = createMockRes();
    errorHandler(new AppError(403, "Forbidden"), {} as Request, r1, next);
    expect(r1.statusCode).toBe(403);
    expect(r1.body).toEqual({ success: false, message: "Forbidden" });

    const r2 = createMockRes();
    const zodResult = registerSchema.safeParse({ name: "A", email: "x", password: "1" });
    errorHandler(zodResult.error, {} as Request, r2, next);
    expect(r2.statusCode).toBe(400);
    expect(r2.body.message).toBe("Validation failed");

    const r3 = createMockRes();
    errorHandler({ code: "P2002" }, {} as Request, r3, next);
    expect(r3.statusCode).toBe(409);

    const r4 = createMockRes();
    errorHandler({ code: "P2025" }, {} as Request, r4, next);
    expect(r4.statusCode).toBe(404);

    const r5 = createMockRes();
    errorHandler({ code: "P2003" }, {} as Request, r5, next);
    expect(r5.statusCode).toBe(400);

    const r6 = createMockRes();
    errorHandler(new Error("Boom"), {} as Request, r6, next);
    expect(r6.statusCode).toBe(500);
    expect(r6.body.success).toBe(false);
  });
});

describe("n8n Webhook Emitter", () => {
  it("is a no-op when N8N_WEBHOOK_URL is unset", async () => {
    const prev = process.env.N8N_WEBHOOK_URL;
    delete process.env.N8N_WEBHOOK_URL;
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await emitWebhookEvent("ticket.created", { ticketNumber: 1 });
    expect(fetchSpy).not.toHaveBeenCalled();

    if (prev !== undefined) process.env.N8N_WEBHOOK_URL = prev;
    fetchSpy.mockRestore();
  });

  it("posts JSON payload and swallows non-2xx or network errors", async () => {
    process.env.N8N_WEBHOOK_URL = "http://localhost:5678/webhook/pilotdesk-events";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("ok", { status: 200 }))
      .mockResolvedValueOnce(new Response("fail", { status: 500 }))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"));

    await emitWebhookEvent("ticket.created", { ticketNumber: 10 });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit).body));
    expect(body.event).toBe("ticket.created");
    expect(body.data.ticketNumber).toBe(10);

    await expect(emitWebhookEvent("ticket.resolved", { ticketNumber: 10 })).resolves.toBeUndefined();
    await expect(emitWebhookEvent("ticket.closed", { ticketNumber: 10 })).resolves.toBeUndefined();

    fetchSpy.mockRestore();
  });
});
