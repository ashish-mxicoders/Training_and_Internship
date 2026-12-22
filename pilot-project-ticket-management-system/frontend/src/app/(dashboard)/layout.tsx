import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { serverFetch } from "@/lib/server-api";
import { getDepartments } from "@/lib/department-api";
import type { User } from "@/types";

interface MeResponse {
  success: boolean;
  user?: User;
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Server-side par Express /api/auth/me se token & user verify karein
  const { ok, data } = await serverFetch<MeResponse>("/auth/me");

  const departments = await getDepartments();

  if (!ok || !data.user) {
    redirect("/login?expired=1");
  }

  return (
    <AppShell user={data.user} departments={departments}>
      {children}
    </AppShell>
  );
}
