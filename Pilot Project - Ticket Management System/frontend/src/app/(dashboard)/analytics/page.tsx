import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { getHomeRoute } from "@/lib/routes";
import { serverFetch } from "@/lib/server-api";
import type { User } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AnalyticsPage() {
  const { data } = await serverFetch<{ user?: User }>("/auth/me");
  const user = data.user;

  if (!user || (user.role !== "ADMIN" && user.role !== "SUPERVISOR")) {
    redirect(user ? getHomeRoute(user.role) : "/login");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Analytics</h1>
          <p className="text-xs text-muted-foreground">
            Monitor SLA performance, ticket volume, and AI sentiment trends.
          </p>
        </div>
        <Badge variant="secondary">{user.role}</Badge>
      </div>

      <Card className="border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              Analytics Dashboard — Slice 5 Coming Next
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Authorized for {user.name} ({user.role}).
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          KPI summary cards, sentiment breakdown charts, and agent workload metrics will appear here.
        </CardContent>
      </Card>
    </div>
  );
}
