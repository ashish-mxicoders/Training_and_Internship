import { redirect } from "next/navigation";
import { TicketsWorkspace } from "@/components/tickets/TicketsWorkspace";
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
    search?: string;
    from?: string;
    to?: string;
  }>;
}

export default async function TicketsPage({ searchParams }: TicketsPageProps) {
  const sp = await searchParams;
  const query = new URLSearchParams();

  if (sp.page) query.set("page", sp.page);
  if (sp.status) query.set("status", sp.status);
  if (sp.priority) query.set("priority", sp.priority);
  if (sp.departmentId) query.set("departmentId", sp.departmentId);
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
    redirect("/login");
  }

  const tickets =
    ticketsRes.ok && ticketsRes.data.tickets ? ticketsRes.data.tickets : [];
  const pagination =
    ticketsRes.ok && ticketsRes.data.pagination
      ? ticketsRes.data.pagination
      : { page: 1, limit: 20, total: 0, totalPages: 1 };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Tickets</h1>
        <p className="text-xs text-muted-foreground">
          Filter, search, and track support tickets in your queue.
        </p>
      </div>

      <TicketsWorkspace
        tickets={tickets}
        pagination={pagination}
        departments={departments}
        userRole={meRes.data.user.role}
        earliestDate={ticketsRes.ok ? ticketsRes.data.earliestDate : null}
      />
    </div>
  );
}
