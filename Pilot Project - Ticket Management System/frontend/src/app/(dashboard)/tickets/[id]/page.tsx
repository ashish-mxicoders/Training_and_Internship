import { notFound, redirect } from "next/navigation";
import { TicketAuditHistory } from "@/components/tickets/TicketAuditHistory";
import { TicketDetailView } from "@/components/tickets/TicketDetailView";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDepartments } from "@/lib/department-api";
import { serverFetch } from "@/lib/server-api";
import type { StaffMember, TicketDetail, User } from "@/types";

interface TicketDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function TicketDetailPage({ params }: TicketDetailPageProps) {
  const { id } = await params;

  const [ticketRes, meRes, departments] = await Promise.all([
    serverFetch<{ success: boolean; ticket?: TicketDetail }>(`/tickets/${id}`),
    serverFetch<{ success: boolean; user?: User }>("/auth/me"),
    getDepartments(),
  ]);

  if (!meRes.ok || !meRes.data.user) {
    redirect("/login");
  }

  if (ticketRes.status === 404) {
    notFound();
  }

  if (!ticketRes.ok || !ticketRes.data.ticket) {
    redirect("/tickets");
  }

  const user = meRes.data.user;
  const ticket = ticketRes.data.ticket;

  let staff: StaffMember[] = [];
  if (user.role !== "USER") {
    const staffRes = await serverFetch<{ success: boolean; staff?: StaffMember[] }>(
      "/users/staff"
    );
    if (staffRes.ok && staffRes.data.staff) {
      staff = staffRes.data.staff;
    }
  }

  // Server-rendered static slots (Composition Pattern)
  const descriptionSlot = (
    <Card className="border-border">
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Description
        </CardTitle>
      </CardHeader>
      <CardContent className="min-h-[220px] max-h-[160vh] overflow-y-auto pb-6">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
          {ticket.description}
        </p>
      </CardContent>
    </Card>
  );

  return (
    <TicketDetailView
      ticket={ticket}
      departments={departments}
      staff={staff}
      currentUserId={user.id}
      userRole={user.role}
      descriptionSlot={descriptionSlot}
      historySlot={<TicketAuditHistory logs={ticket.auditLogs} />}
    />
  );
}
