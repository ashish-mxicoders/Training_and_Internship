import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { JwtPayload } from "../../middlewares/auth.middleware.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateTicketInput, ListTicketsQuery, UpdateTicketInput } from "./ticket.schema.js";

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
// Helper 2: Assignee sirf active staff (AGENT / SUPERVISOR / ADMIN) ho sakta hai, Customer (USER) nahi!

async function assertValidAssignee(assigneeId : string ){
  const staff = await prisma.user.findUnique({
    where : {id:assigneeId},
    select:{id:true,role:true,isActive:true},
  })
  if(!staff || !staff.isActive || staff.role === "USER"){
    throw new AppError(400, "Invalid assignee : must be an active staff member.");
  }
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


// Shared include config: har ticket query me ek hi safe shape milegi (no passwordHash leak!)
const TICKET_INCLUDE = {
  creator: { select: { id: true, name: true, email: true } },
  assignee: { select: { id: true, name: true, email: true } },
  department: { select: { id: true, name: true } },
} satisfies Prisma.TicketInclude;

export async function createTicket(userId: string, input: CreateTicketInput) {

  if(input.departmentId){
    await assertDepartmentExists(input.departmentId);
  }

  return prisma.ticket.create({
    data: {
      title: input.title,
      description: input.description,
      priority: input.priority ?? "MEDIUM",
      creatorId: userId,
      departmentId: input.departmentId ?? null,
    },
    include: TICKET_INCLUDE,
  });
}

export async function listTickets(user: JwtPayload, query: ListTicketsQuery) {
  const roleWhere: Prisma.TicketWhereInput = {};

  // Role-Scoping: kaun kya dekh sakta hai
  if (user.role === "USER") {
    roleWhere.creatorId = user.userId; // Customer sirf apne banaye hue tickets dekhega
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
  if (query.departmentId) where.departmentId = query.departmentId;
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
    tickets,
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
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: TICKET_INCLUDE,
  });

  if (!ticket) {
    throw new AppError(404, "Ticket not found.");
  }

  // Customer kisi aur ke ticket ki ID daal kar nahi dekh sakta
  if (user.role === "USER" && ticket.creatorId !== user.userId) {
    throw new AppError(403, "Forbidden: You can only view your own tickets.");
  }

  if(user.role ==="AGENT"){
    await assertAgentTicketAccess(ticket, user.userId)
  }

  return ticket;
}

export async function updateTicket(ticketId: string, user: JwtPayload, input: UpdateTicketInput) {
  // Step 1: Check karo ticket DB me exist karta hai
  const existing = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!existing) {
    throw new AppError(404, "Ticket not found.");
  }

  // Step 2: Role & ownership authorization check
  await assertTicketUpdateAllowed(existing, user, input);

  // Step 3: Foreign Key business validation (taaki galat ID pe 500 crash na aaye)
  if (input.departmentId) {
    await assertDepartmentExists(input.departmentId);
  }
  if (input.assigneeId) {
    await assertValidAssignee(input.assigneeId);
  }

  // Step 4: Sirf bheje gaye fields update karo (exactOptionalPropertyTypes safe)
  const data: Prisma.TicketUncheckedUpdateInput = {};
  if (input.status !== undefined) data.status = input.status;
  if (input.priority !== undefined) data.priority = input.priority;
  if (input.assigneeId !== undefined) data.assigneeId = input.assigneeId;
  if (input.departmentId !== undefined) data.departmentId = input.departmentId;

  return prisma.ticket.update({
    where: { id: ticketId },
    data,
    include: TICKET_INCLUDE,
  });
}