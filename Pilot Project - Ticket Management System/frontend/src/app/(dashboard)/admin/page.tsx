import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getHomeRoute } from "@/lib/routes";
import { serverFetch } from "@/lib/server-api";
import type { User } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AdminPage() {
  const { data } = await serverFetch<{ user?: User }>("/auth/me");
  const user = data.user;

  if (!user || user.role !== "ADMIN") {
    redirect(user ? getHomeRoute(user.role) : "/login");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Admin Panel</h1>
          <p className="text-xs text-muted-foreground">
            Manage workspace users, roles, departments, and system configuration.
          </p>
        </div>
        <Badge variant="secondary">ADMIN ONLY</Badge>
      </div>

      <Card className="border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              Administration — Slice 5 Coming Next
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Signed in as {user.name} ({user.email}).
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          User role management, department setup, and audit controls will be wired here.
        </CardContent>
      </Card>
    </div>
  );
}
