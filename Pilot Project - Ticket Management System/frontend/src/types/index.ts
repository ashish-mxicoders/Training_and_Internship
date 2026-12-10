export type Role = "USER" | "AGENT" | "SUPERVISOR" | "ADMIN"

export interface User{
    id:string;
    name : string;
    email:string;
    role:Role;
    isActive?:boolean;
    departmentId?:string|null;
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
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}