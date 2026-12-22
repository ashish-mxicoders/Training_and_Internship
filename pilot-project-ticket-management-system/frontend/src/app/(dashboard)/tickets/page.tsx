import { Suspense } from "react";
import { redirect } from "next/navigation";
import { TicketTable } from "@/components/tickets/TicketTable";
import { TicketsWorkspace } from "@/components/tickets/TicketsWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { getDepartments } from "@/lib/department-api";
import { serverFetch } from "@/lib/server-api";
import type { PaginationMeta, Ticket, User } from "@/types";

interface TicketsApiResponse {
  success: boolean;
  tickets?: Ticket[];
  earliestDate?: string | null;
  pagination?: PaginationMeta;
  message?: string;
}

interface MeResponse {
  success: boolean;
  user?: User;
}

interface TicketsPageProps {
  searchParams: Promise<{
    page?: string;
    status?: string;
    priority?: string;
    departmentId?: string;
    assigneeId?: string;
    unassigned?: string;
    isEscalated?: string;
    aiSentiment?: string;
    search?: string;
    from?: string;
    to?: string;
  }>;
}

function TicketsStreamFallback() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-34" />
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="space-y-2 rounded border border-border p-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}

async function TicketsDataSection({ searchParams }: TicketsPageProps) {
  const sp = await searchParams;
  const query = new URLSearchParams();

  if (sp.page) query.set("page", sp.page);
  if (sp.status) query.set("status", sp.status);
  if (sp.priority) query.set("priority", sp.priority);
  if (sp.departmentId) query.set("departmentId", sp.departmentId);
  if (sp.assigneeId) query.set("assigneeId", sp.assigneeId);
  if (sp.unassigned) query.set("unassigned", sp.unassigned);
  if (sp.isEscalated) query.set("isEscalated", sp.isEscalated);
  if (sp.aiSentiment) query.set("aiSentiment", sp.aiSentiment);
  if (sp.search) query.set("search", sp.search);
  if (sp.from) query.set("from", sp.from);
  if (sp.to) query.set("to", sp.to);

  // Parallel server fetch: tickets (no-store) + departments (cached) + current user role
  const [ticketsRes, departments, meRes] = await Promise.all([
    serverFetch<TicketsApiResponse>(`/tickets?${query.toString()}`),
    getDepartments(),
    serverFetch<MeResponse>("/auth/me"),
  ]);

  if (!meRes.ok || !meRes.data.user) {
    redirect("/login?expired=1");
  }

  const tickets =
    ticketsRes.ok && ticketsRes.data.tickets ? ticketsRes.data.tickets : [];
  const pagination =
    ticketsRes.ok && ticketsRes.data.pagination
      ? ticketsRes.data.pagination
      : { page: 1, limit: 20, total: 0, totalPages: 1 };

  return (
    <TicketsWorkspace
      tickets={tickets}
      departments={departments}
      userRole={meRes.data.user.role}
      earliestDate={ticketsRes.ok ? ticketsRes.data.earliestDate : null}
      tableSlot={
        <TicketTable
          tickets={tickets}
          pagination={pagination}
          userRole={meRes.data.user.role}
        />
      }
    />
  );
}

export default function TicketsPage({ searchParams }: TicketsPageProps) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Tickets</h1>
        <p className="text-xs text-muted-foreground">
          Filter, search, and track support tickets in your queue.
        </p>
      </div>

      {/* Suspense Streaming: Header turant dikhega jabki tickets data stream hota hai */}
      <Suspense fallback={<TicketsStreamFallback />}>
        <TicketsDataSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
