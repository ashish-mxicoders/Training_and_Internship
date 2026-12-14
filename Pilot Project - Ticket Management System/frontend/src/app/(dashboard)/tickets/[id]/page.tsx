import { notFound, redirect } from "next/navigation";
import { TicketDetailView } from "@/components/tickets/TicketDetailView";
import { getDepartments } from "@/lib/department-api";
import { serverFetch } from "@/lib/server-api";
import type { StaffMember, TicketDetail, User } from "@/types";

interface TicketDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function TicketDetailPage({
  params,
}: TicketDetailPageProps) {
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
  let staff: StaffMember[] = [];
  if (user.role !== "USER") {
    const staffRes = await serverFetch<{
      success: boolean;
      staff?: StaffMember[];
    }>("/users/staff");
    if (staffRes.ok && staffRes.data.staff) {
      staff = staffRes.data.staff;
    }
  }

  return (
    <TicketDetailView
      ticket={ticketRes.data.ticket}
      departments={departments}
      staff={staff}
      currentUserId={user.id}
      userRole={user.role}
    />
  );
}
