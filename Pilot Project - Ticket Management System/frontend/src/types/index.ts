export type Role = "USER" | "AGENT" | "SUPERVISOR" | "ADMIN"

export interface User{
    id:string;
    name : string;
    email:string;
    role:Role;
    isActive?:boolean;
    authProvider?: "LOCAL" | "GOOGLE" | "BOTH";
    avatarUrl?: string | null;
    hasPassword?: boolean;
    departmentId?:string|null;
    department?: { id: string; name: string } | null;
    createdAt?:string;
}

export type TicketStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "WAITING_ON_CUSTOMER"
  | "RESOLVED"
  | "CLOSED";

export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface Department {
  id: string;
  name: string;
  description: string | null;
  _count?: {
    users: number;
    tickets: number;
  };
}

export interface TicketUserSummary {
  id: string;
  name: string;
  email: string;
}

export interface Ticket {
  id: string;
  ticketNumber: number;
  title: string;
  description: string;
  status: TicketStatus;
  priority: Priority;
  creatorId: string;
  creator: TicketUserSummary;
  assigneeId: string | null;
  assignee: TicketUserSummary | null;
  departmentId: string | null;
  department: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  isEscalated: boolean;
  escalatedToRole: Role | null;
aiStatus: AiStatus;
aiSentiment: Sentiment | null;
aiReasoning: string | null;
aiSummary: string | null;
aiSuggestedReply: string | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type AuditAction =
  | "TICKET_CREATED"
  | "STATUS_CHANGED"
  | "PRIORITY_CHANGED"
  | "ASSIGNED"
  | "DEPARTMENT_CHANGED"
  | "AI_TRIAGED"
  | "ESCALATED";

export interface TicketComment {
  id: string;
  body: string;
  isInternal: boolean;
  ticketId: string;
  authorId: string;
  author: { id: string; name: string; role: Role };
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: AuditAction;
  oldValue: string | null;
  newValue: string | null;
  ticketId: string;
  actorId: string;
  actor: { id: string; name: string; role: Role };
  createdAt: string;
}

export interface TicketDetail extends Ticket {
  comments: TicketComment[];
  auditLogs: AuditLog[];
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  departmentId: string | null;
}

export type Sentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE" | "ANGRY";
export type AiStatus = "PENDING" | "COMPLETED" | "FAILED" | "SKIPPED";

export type AnalyticsRange = "7d" | "30d" | "all";

export interface AnalyticsOverview {
  range: AnalyticsRange;
  kpis: {
    total: number;
    active: number;
    resolved: number;
    escalated: number;
    unassigned: number;
  };
  byStatus: { status: TicketStatus; count: number }[];
  byPriority: { priority: Priority; count: number }[];
  bySentiment: { sentiment: Sentiment; count: number }[];
  byDepartment: { departmentId: string | null; department: string; count: number }[];
  dailyTrend: { date: string; created: number; resolved: number }[];
  agentWorkload: {
    id: string;
    name: string;
    role: Role;
    department: string;
    assigned: number;
    active: number;
    completed: number;
  }[];
}