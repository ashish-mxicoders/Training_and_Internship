import { redirect } from "next/navigation";
import { AnalyticsDashboard } from "@/components/analytics/AnalyticsDashboard";
import { getHomeRoute } from "@/lib/routes";
import { serverFetch } from "@/lib/server-api";
import type { AnalyticsOverview, AnalyticsRange, User } from "@/types";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const sp = await searchParams;
  const range: AnalyticsRange =
    sp.range === "7d" || sp.range === "all" ? sp.range : "30d";

  const [{ data: meData }, { ok, data: overviewData }] = await Promise.all([
    serverFetch<{ user?: User }>("/auth/me"),
    serverFetch<AnalyticsOverview & { success?: boolean }>(
      `/analytics/overview?range=${range}`
    ),
  ]);

  const user = meData.user;
  if (!user || (user.role !== "ADMIN" && user.role !== "SUPERVISOR")) {
    redirect(user ? getHomeRoute(user.role) : "/login?expired=1");
  }

  if (!ok || !overviewData.kpis) {
    return (
      <div className="rounded border border-destructive/30 bg-destructive/5 p-4 text-xs text-destructive">
        Failed to load analytics overview.
      </div>
    );
  }

  return <AnalyticsDashboard data={overviewData} />;
}
