import { prisma } from "../../config/prisma.js";
import type { Prisma, Role } from "../../generated/prisma/client.js";
import type { JwtPayload } from "../../middlewares/auth.middleware.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateTicketInput, ListTicketsQuery, UpdateTicketInput } from "./ticket.schema.js";
import { enqueueTicketTriage } from "../../queues/ticket.queue.js";
import { emitWebhookEvent } from "../../utils/webhook.js";

// Helper 1: Check karo ki department DB me sach me exist karta hai (P2003 500 crash se bachne ke liye)
async function assertDepartmentExists(departmentId:string){
  const dept = await prisma.department.findUnique({
    where : {id:departmentId},
    select: {id:true},
  });
  if(!dept){
    throw new AppError(404, "Department Not Found.")
  }
}
export function isTicketLockedByEscalation(
  escalatedToRole: Role | null | undefined,
  userRole: Role
): boolean {
  if (!escalatedToRole) return false;
  if (userRole === "AGENT" && (escalatedToRole === "SUPERVISOR" || escalatedToRole === "ADMIN")) {
    return true;
  }
  if (userRole === "SUPERVISOR" && escalatedToRole === "ADMIN") {
    return true;
  }
  return false;
}

export function assertNotLockedByEscalation(
  ticket: { escalatedToRole: Role | null },
  userRole: Role
) {
  if (isTicketLockedByEscalation(ticket.escalatedToRole, userRole)) {
    throw new AppError(
      403,
      `Forbidden: This ticket is escalated to ${ticket.escalatedToRole} and locked for your role until reassigned back.`
    );
  }
}

// Helper 2: Assignee sirf active staff (AGENT / SUPERVISOR / ADMIN) ho sakta hai, Customer (USER) nahi!
async function assertValidAssignee(assigneeId: string) {
  const staff = await prisma.user.findUnique({
    where: { id: assigneeId },
    select: { id: true, role: true, isActive: true },
  });
  if (!staff || !staff.isActive || staff.role === "USER") {
    throw new AppError(400, "Invalid assignee : must be an active staff member.");
  }
  return staff;
}
// Helper 3: Agent sirf apna assigned ticket ya apni team ki unassigned queue hi dekh/update kar sakta hai

async function assertAgentTicketAccess(
  ticket : {assigneeId:string | null ; departmentId: string | null },
  agentUserId:string
){
  if(ticket.assigneeId === agentUserId) return ; //khud to assigned hai -> allow

  const agent = await prisma.user.findUnique({
    where : {id:agentUserId},
    select:{departmentId:true}
  });

  const isUnassignedInSameDept= 
    ticket.assigneeId === null &&
    agent?.departmentId !==null &&
    ticket.departmentId === agent?.departmentId;

  if (!isUnassignedInSameDept) {
    throw new AppError(403, "Forbidden: Ticket is outside your department or assignment.");
  }
}

// Helper 4: Update karte waqt check karo ki user ko ye changes karne ki permission hai ya nahi
async function assertTicketUpdateAllowed(
  existing: { assigneeId: string | null; departmentId: string | null },
  user: JwtPayload,
  input: UpdateTicketInput
) {
  // Supervisor & Admin kisi bhi ticket ke saare fields update kar sakte hain
  if (user.role === "SUPERVISOR" || user.role === "ADMIN") {
    return;
  }

  // Agent sirf apna assigned ya apni team ki unassigned queue ka ticket hi update kar sakta hai
  if (user.role === "AGENT") {
    await assertAgentTicketAccess(existing, user.userId);

    // Agent kisi aur agent ko ticket assign nahi kar sakta (sirf khud claim ya unassign kare)
    if (
      input.assigneeId !== undefined &&
      input.assigneeId !== null &&
      input.assigneeId !== user.userId
    ) {
      throw new AppError(403, "Forbidden: Agents cannot assign tickets to other users.");
    }

    // Department sirf Supervisor/Admin badal sakte hain
    if (input.departmentId !== undefined) {
      throw new AppError(403, "Forbidden: Only supervisors or admins can change department.");
    }
    return;
  }

  throw new AppError(403, "Forbidden: You do not have permission to update tickets.");
}

// Helper-5 Comments aur Ticket Detail dono me yahi ek access guard reuse hoga!
export async function assertTicketReadAccess(ticketId: string, user: JwtPayload) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      status: true,
      escalatedToRole: true,
      creatorId: true,
      assigneeId: true,
      departmentId: true,
      deletedAt: true,
      userDeletedAt: true,
    },
  });
  if (!ticket || ticket.deletedAt) throw new AppError(404, "Ticket not found.");

  if (user.role === "USER") {
    if (ticket.userDeletedAt) throw new AppError(404, "Ticket not found.");
    if (ticket.creatorId !== user.userId) {
      throw new AppError(403, "Forbidden: You can only access your own tickets.");
    }
  }
  if (user.role === "AGENT") {
    await assertAgentTicketAccess(ticket, user.userId);
  }
  return ticket;
}

// Shared include config: har ticket query me ek hi safe shape milegi (no passwordHash leak!)
const TICKET_INCLUDE = {
  creator: { select: { id: true, name: true, email: true } },
  assignee: { select: { id: true, name: true, email: true } },
  department: { select: { id: true, name: true } },
} satisfies Prisma.TicketInclude;

export async function createTicket(user: JwtPayload, input: CreateTicketInput) {
  if (input.departmentId) {
    await assertDepartmentExists(input.departmentId);
  }

  // Security: Customer (USER) khud priority set nahi kar sakta; backend + Gemini AI decide karenge
  const initialPriority = user.role === "USER" ? "MEDIUM" : (input.priority ?? "MEDIUM");

  const ticket = await prisma.$transaction(async (tx) => {
    const created = await tx.ticket.create({
      data: {
        title: input.title,
        description: input.description,
        priority: initialPriority,
        creatorId: user.userId,
        departmentId: input.departmentId ?? null,
      },
      include: TICKET_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        action: "TICKET_CREATED",
        oldValue: null,
        newValue: created.status,
        ticketId: created.id,
        actorId: user.userId,
      },
    });

    return created;
  });

  // Non-blocking background AI triage job push karo (user ko wait nahi karna padega!)
  await enqueueTicketTriage(ticket.id);
  void emitWebhookEvent("ticket.created", {
  ticketId: ticket.id,
  ticketNumber: ticket.ticketNumber,
  title: ticket.title,
  userEmail: ticket.creator.email,
  userName: ticket.creator.name,
});
  return ticket;
}

export async function listTickets(user: JwtPayload, query: ListTicketsQuery) {
  const roleWhere: Prisma.TicketWhereInput = { deletedAt: null };

  // Role-Scoping: kaun kya dekh sakta hai
  if (user.role === "USER") {
    roleWhere.creatorId = user.userId; // Customer sirf apne banaye hue tickets dekhega
    roleWhere.userDeletedAt = null;
  } else if (user.role === "AGENT") {
    const agent = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { departmentId: true },
    });
    // Agent ko apne assigned tickets + apni team ki unassigned queue dikhegi
    roleWhere.OR = [
      { assigneeId: user.userId },
      ...(agent?.departmentId ? [{ departmentId: agent.departmentId, assigneeId: null }] : []),
    ];
  }
  // SUPERVISOR aur ADMIN ko saare tickets dikhenge

  const where: Prisma.TicketWhereInput = { ...roleWhere };

  if (query.status) where.status = query.status;
  if (query.priority) where.priority = query.priority;
  if (query.departmentId) {
    where.departmentId = query.departmentId === "NONE" ? null : query.departmentId;
  }
  if (query.assigneeId) where.assigneeId = query.assigneeId;
  if (query.unassigned === "true") where.assigneeId = null;
  if (query.isEscalated === "true") where.isEscalated = true;
  if (query.aiSentiment) where.aiSentiment = query.aiSentiment;
  if (query.from || query.to) {
    where.createdAt = {
      ...(query.from && { gte: new Date(`${query.from}T00:00:00.000Z`) }),
      ...(query.to && { lte: new Date(`${query.to}T23:59:59.999Z`) }),
    };
  }
  if (query.search) {
    // AND use kiya taaki search filter Agent ke OR condition ko overwrite na kare!
    where.AND = [
      {
        OR: [
          { title: { contains: query.search, mode: "insensitive" } },
          { description: { contains: query.search, mode: "insensitive" } },
        ],
      },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  // Data, total count, aur user ke scope ka sabse pehla ticket date parallel me fetch honge
  const [tickets, total, earliest] = await Promise.all([
    prisma.ticket.findMany({
      where,
      include: TICKET_INCLUDE,
      orderBy: { createdAt: "desc" },
      skip,
      take: query.limit,
    }),
    prisma.ticket.count({ where }),
    prisma.ticket.findFirst({
      where: roleWhere,
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
  ]);

  return {
    tickets:
      user.role === "USER"
        ? tickets.map((t) => ({ ...t, isEscalated: false, escalatedToRole: null }))
        : tickets,
    earliestDate: earliest?.createdAt.toISOString() ?? null,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getTicketById(ticketId: string, user: JwtPayload) {
  await assertTicketReadAccess(ticketId, user);

  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: {
      ...TICKET_INCLUDE,
      comments: {
        // CRITICAL SECURITY: Customer (USER) ko isInternal: true notes KABHI nahi dikhne chahiye!
        ...(user.role === "USER" ? { where: { isInternal: false } } : {}),
        orderBy: { createdAt: "asc" },
        include: { author: { select: { id: true, name: true, role: true } } },
      },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { id: true, name: true, role: true } } },
      },
    },
  });

  if (!ticket) {
    throw new AppError(404, "Ticket not found.");
  }

  return user.role === "USER"
    ? { ...ticket, isEscalated: false, escalatedToRole: null, auditLogs: [] }
    : ticket;
}

export async function updateTicket(ticketId: string, user: JwtPayload, input: UpdateTicketInput) {
  // Step 1: Check karo ticket DB me exist karta hai aur closed/deleted nahi hai
  const existing = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!existing || existing.deletedAt) {
    throw new AppError(404, "Ticket not found.");
  }
  if (existing.status === "CLOSED") {
    throw new AppError(400, "Closed tickets are locked and cannot be updated.");
  }

  // Step 1b: Escalation lock — escalate hone ke baad lower role changes nahi kar sakta
  assertNotLockedByEscalation(existing, user.role);

  // Step 2: Role & ownership authorization check
  await assertTicketUpdateAllowed(existing, user, input);

  // Step 3: Foreign Key business validation (taaki galat ID pe 500 crash na aaye)
  if (input.departmentId) {
    await assertDepartmentExists(input.departmentId);
  }
  const newAssignee = input.assigneeId ? await assertValidAssignee(input.assigneeId) : null;

  // Audit trail entries build karo (oldValue vs newValue)
const auditEntries: Prisma.AuditLogCreateManyInput[] = [];
if (input.status !== undefined && input.status !== existing.status) {
  auditEntries.push({
    action: "STATUS_CHANGED",
    oldValue: existing.status,
    newValue: input.status,
    ticketId,
    actorId: user.userId,
  });
}
if (input.priority !== undefined && input.priority !== existing.priority) {
  auditEntries.push({
    action: "PRIORITY_CHANGED",
    oldValue: existing.priority,
    newValue: input.priority,
    ticketId,
    actorId: user.userId,
  });
}
if (input.assigneeId !== undefined && input.assigneeId !== existing.assigneeId) {
  auditEntries.push({
    action: "ASSIGNED",
    oldValue: existing.assigneeId ?? "Unassigned",
    newValue: input.assigneeId ?? "Unassigned",
    ticketId,
    actorId: user.userId,
  });
}
if (input.departmentId !== undefined && input.departmentId !== existing.departmentId) {
  auditEntries.push({
    action: "DEPARTMENT_CHANGED",
    oldValue: existing.departmentId ?? "None",
    newValue: input.departmentId ?? "None",
    ticketId,
    actorId: user.userId,
  });
}

  // Step 4: Sirf bheje gaye fields update karo (exactOptionalPropertyTypes safe)
  const data: Prisma.TicketUncheckedUpdateInput = {};
  if (input.status !== undefined) data.status = input.status;
  if (input.priority !== undefined) data.priority = input.priority;
  if (input.assigneeId !== undefined) data.assigneeId = input.assigneeId;
  if (input.departmentId !== undefined) data.departmentId = input.departmentId;

  // De-escalation on handback:
  // - Agar Supervisor/Admin escalated ticket kisi AGENT ko reassign kare -> unlock (clear escalation)
  // - Agar Admin ADMIN-escalated ticket kisi SUPERVISOR ko reassign kare -> hand back to SUPERVISOR
  if (newAssignee && existing.escalatedToRole) {
    if (newAssignee.role === "AGENT") {
      data.isEscalated = false;
      data.escalatedToRole = null;
      auditEntries.push({
        action: "ESCALATED",
        oldValue: existing.escalatedToRole,
        newValue: "NONE",
        ticketId,
        actorId: user.userId,
      });
    } else if (newAssignee.role === "SUPERVISOR" && existing.escalatedToRole === "ADMIN") {
      data.isEscalated = true;
      data.escalatedToRole = "SUPERVISOR";
      auditEntries.push({
        action: "ESCALATED",
        oldValue: "ADMIN",
        newValue: "SUPERVISOR",
        ticketId,
        actorId: user.userId,
      });
    }
  }

  // Step 5: Transaction: Ticket update aur AuditLog dono ek saath pass honge ya dono rollback honge!
  const updated = await prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.update({
      where: { id: ticketId },
      data,
      include: TICKET_INCLUDE,
    });

    if (auditEntries.length > 0) {
      await tx.auditLog.createMany({ data: auditEntries });
    }

    return ticket;
  });

  if (input.status === "RESOLVED" && existing.status !== "RESOLVED") {
    void emitWebhookEvent("ticket.resolved", {
      ticketId: updated.id,
      ticketNumber: updated.ticketNumber,
      title: updated.title,
      userEmail: updated.creator.email,
      userName: updated.creator.name,
    });
  }

  if (input.status === "CLOSED") {
    void emitWebhookEvent("ticket.closed", {
      ticketId: updated.id,
      ticketNumber: updated.ticketNumber,
      title: updated.title,
      userEmail: updated.creator.email,
      userName: updated.creator.name,
      closedByRole: user.role,
    });
  }

  return updated;
  
}

// Role-based manual escalation: AGENT -> SUPERVISOR -> ADMIN
export async function escalateTicket(ticketId: string, user: JwtPayload) {
  const existing = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!existing || existing.deletedAt) {
    throw new AppError(404, "Ticket not found.");
  }
  if (existing.status === "CLOSED") {
    throw new AppError(400, "Closed tickets cannot be escalated.");
  }

  let targetRole: "SUPERVISOR" | "ADMIN";
  if (user.role === "AGENT") {
    await assertAgentTicketAccess(existing, user.userId);
    if (existing.escalatedToRole) {
      throw new AppError(400, `Ticket is already escalated to ${existing.escalatedToRole}.`);
    }
    targetRole = "SUPERVISOR";
  } else if (user.role === "SUPERVISOR") {
    if (existing.escalatedToRole === "ADMIN") {
      throw new AppError(400, "Ticket is already escalated to ADMIN.");
    }
    targetRole = "ADMIN";
  } else {
    throw new AppError(403, "Forbidden: Only agents or supervisors can escalate tickets.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.update({
      where: { id: ticketId },
      data: {
        isEscalated: true,
        escalatedToRole: targetRole,
      },
      include: TICKET_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        action: "ESCALATED",
        oldValue: existing.escalatedToRole ?? "NONE",
        newValue: targetRole,
        ticketId,
        actorId: user.userId,
      },
    });

    return ticket;
  });

  const recipients = await prisma.user.findMany({
    where: { isActive: true, role: targetRole },
    select: { email: true, name: true },
  });

  void emitWebhookEvent("ticket.escalated", {
    ticketId: updated.id,
    ticketNumber: updated.ticketNumber,
    title: updated.title,
    escalatedToRole: targetRole,
    notifyEmails: recipients.map((r) => r.email).join(", "),
    userEmail: updated.creator.email,
    userName: updated.creator.name,
  });

  return updated;
}

// Role-scoped soft delete:
// - USER: sirf apna ticket apni dashboard se hide kar sakta hai (userDeletedAt); staff ko dikhta rahega
// - AGENT / SUPERVISOR / ADMIN: globally delete karta hai (deletedAt), sabke dashboard se hat jayega
export async function deleteTicket(ticketId: string, user: JwtPayload) {
  const existing = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!existing || existing.deletedAt) {
    throw new AppError(404, "Ticket not found.");
  }

  if (user.role === "USER") {
    if (existing.creatorId !== user.userId) {
      throw new AppError(403, "Forbidden: You can only delete your own tickets.");
    }
    if (existing.userDeletedAt) {
      throw new AppError(404, "Ticket not found.");
    }
    await prisma.ticket.update({
      where: { id: ticketId },
      data: { userDeletedAt: new Date() },
    });
    return { scope: "USER" as const };
  }

  if (user.role === "AGENT") {
    assertNotLockedByEscalation(existing, user.role);
    await assertAgentTicketAccess(existing, user.userId);
  } else if (user.role === "SUPERVISOR") {
    assertNotLockedByEscalation(existing, user.role);
  }

  await prisma.ticket.update({
    where: { id: ticketId },
    data: { deletedAt: new Date() },
  });
  return { scope: "GLOBAL" as const };
}

// Close ticket: USER (apna ticket) aur Staff (AGENT/SUPERVISOR/ADMIN) dono close kar sakte hain
export async function closeTicket(ticketId: string, user: JwtPayload) {
  const existing = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!existing || existing.deletedAt) {
    throw new AppError(404, "Ticket not found.");
  }

  if (user.role === "USER") {
    if (existing.creatorId !== user.userId) {
      throw new AppError(403, "Forbidden: You can only close your own tickets.");
    }
    if (existing.userDeletedAt) {
      throw new AppError(404, "Ticket not found.");
    }
  } else if (user.role === "AGENT") {
    assertNotLockedByEscalation(existing, user.role);
    await assertAgentTicketAccess(existing, user.userId);
  } else if (user.role === "SUPERVISOR") {
    assertNotLockedByEscalation(existing, user.role);
  }

  if (existing.status === "CLOSED") {
    throw new AppError(400, "Ticket is already closed.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.update({
      where: { id: ticketId },
      data: { status: "CLOSED" },
      include: TICKET_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        action: "STATUS_CHANGED",
        oldValue: existing.status,
        newValue: "CLOSED",
        ticketId,
        actorId: user.userId,
      },
    });

    return ticket;
  });

  void emitWebhookEvent("ticket.closed", {
    ticketId: updated.id,
    ticketNumber: updated.ticketNumber,
    title: updated.title,
    userEmail: updated.creator.email,
    userName: updated.creator.name,
    closedByRole: user.role,
  });

  return updated;
}