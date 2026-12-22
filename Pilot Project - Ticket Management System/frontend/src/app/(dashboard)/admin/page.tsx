import { redirect } from "next/navigation";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { getHomeRoute } from "@/lib/routes";
import { serverFetch } from "@/lib/server-api";
import type { Department, User } from "@/types";

export default async function AdminPage() {
  const { data: meData } = await serverFetch<{ user?: User }>("/auth/me");
  const user = meData.user;

  if (!user || (user.role !== "ADMIN" && user.role !== "SUPERVISOR")) {
    redirect(user ? getHomeRoute(user.role) : "/login?expired=1");
  }

  const [deptRes, usersRes] = await Promise.all([
    serverFetch<{ departments?: Department[] }>("/departments"),
    serverFetch<{ users?: User[] }>("/users"),
  ]);

  return (
    <AdminWorkspace
      currentUser={user}
      departments={deptRes.data.departments ?? []}
      users={usersRes.data.users ?? []}
    />
  );
}
