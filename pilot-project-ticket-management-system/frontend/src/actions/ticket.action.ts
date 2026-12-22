"use server";

import { revalidatePath } from "next/cache";
import { serverFetch } from "@/lib/server-api";
import type { Priority, Ticket, TicketComment, TicketStatus } from "@/types";

interface CreateTicketInput {
  title: string;
  description: string;
  priority?: Priority;
  departmentId?: string;
}

interface UpdateTicketInput {
  status?: TicketStatus;
  priority?: Priority;
  assigneeId?: string | null;
  departmentId?: string | null;
}

export async function createTicketAction(input: CreateTicketInput) {
  const { ok, data } = await serverFetch<{ success: boolean; ticket?: Ticket; message?: string }>(
    "/tickets",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );

  if (!ok || !data.ticket) {
    return { success: false as const, error: data.message ?? "Failed to create ticket" };
  }

  revalidatePath("/tickets");
  return { success: true as const, ticket: data.ticket };
}

export async function updateTicketAction(ticketId: string, input: UpdateTicketInput) {
  const { ok, data } = await serverFetch<{ success: boolean; ticket?: Ticket; message?: string }>(
    `/tickets/${ticketId}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );

  if (!ok || !data.ticket) {
    return { success: false as const, error: data.message ?? "Failed to update ticket" };
  }

  revalidatePath("/tickets");
  revalidatePath(`/tickets/${ticketId}`);
  return { success: true as const, ticket: data.ticket };
}

export async function addCommentAction(
  ticketId: string,
  body: string,
  isInternal: boolean
) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    comment?: TicketComment;
    message?: string;
  }>(`/tickets/${ticketId}/comments`, {
    method: "POST",
    body: JSON.stringify({ body, isInternal }),
  });

  if (!ok || !data.comment) {
    return { success: false as const, error: data.message ?? "Failed to post comment" };
  }

  revalidatePath(`/tickets/${ticketId}`);
  return { success: true as const, comment: data.comment };
}

export async function summarizeTicketAction(ticketId: string) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    aiSummary?: string;
    message?: string;
  }>(`/tickets/${ticketId}/ai/summarize`, { method: "POST" });

  if (!ok || !data.aiSummary) {
    return { success: false as const, error: data.message ?? "Failed to summarize thread" };
  }

  revalidatePath(`/tickets/${ticketId}`);
  return { success: true as const, aiSummary: data.aiSummary };
}

export async function draftReplyAction(ticketId: string) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    aiSuggestedReply?: string;
    message?: string;
  }>(`/tickets/${ticketId}/ai/draft-reply`, { method: "POST" });

  if (!ok || !data.aiSuggestedReply) {
    return { success: false as const, error: data.message ?? "Failed to draft reply" };
  }

  revalidatePath(`/tickets/${ticketId}`);
  return { success: true as const, aiSuggestedReply: data.aiSuggestedReply };
}

export async function escalateTicketAction(ticketId: string) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    ticket?: Ticket;
    message?: string;
  }>(`/tickets/${ticketId}/escalate`, { method: "POST" });

  if (!ok || !data.ticket) {
    return { success: false as const, error: data.message ?? "Failed to escalate ticket" };
  }

  revalidatePath("/tickets");
  revalidatePath(`/tickets/${ticketId}`);
  return { success: true as const, ticket: data.ticket };
}

export async function deleteTicketAction(ticketId: string) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    scope?: "USER" | "GLOBAL";
    message?: string;
  }>(`/tickets/${ticketId}`, { method: "DELETE" });

  if (!ok) {
    return { success: false as const, error: data.message ?? "Failed to delete ticket" };
  }

  revalidatePath("/tickets");
  return { success: true as const, scope: data.scope };
}

export async function closeTicketAction(ticketId: string) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    ticket?: Ticket;
    message?: string;
  }>(`/tickets/${ticketId}/close`, { method: "POST" });

  if (!ok || !data.ticket) {
    return { success: false as const, error: data.message ?? "Failed to close ticket" };
  }

  revalidatePath("/tickets");
  revalidatePath(`/tickets/${ticketId}`);
  return { success: true as const, ticket: data.ticket };
}

export async function retryTriageAction(ticketId: string) {
  const { ok, data } = await serverFetch<{
    success: boolean;
    aiStatus?: string;
    message?: string;
  }>(`/tickets/${ticketId}/ai/retry`, { method: "POST" });

  if (!ok) {
    return { success: false as const, error: data.message ?? "Failed to retry AI triage" };
  }

  revalidatePath("/tickets");
  revalidatePath(`/tickets/${ticketId}`);
  return { success: true as const };
}