"use client";

import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Ticket as TicketIcon,
  UserX,
} from "lucide-react";
import type { AnalyticsOverview, AnalyticsRange } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const SENTIMENT_COLORS: Record<string, string> = {
  ANGRY: "#ef4444",
  NEGATIVE: "#f59e0b",
  NEUTRAL: "#64748b",
  POSITIVE: "#10b981",
};

const STATUS_LABELS: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  WAITING_ON_CUSTOMER: "Waiting",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

interface AnalyticsDashboardProps {
  data: AnalyticsOverview;
}

export function AnalyticsDashboard({ data }: AnalyticsDashboardProps) {
  const router = useRouter();

  function handleRangeChange(nextRange: AnalyticsRange) {
    router.push(`/analytics?range=${nextRange}`);
  }

  const kpiCards = [
    {
      label: "Total Tickets",
      value: data.kpis.total,
      icon: TicketIcon,
      accent: "text-primary",
      href: "/tickets",
    },
    {
      label: "Active Queue",
      value: data.kpis.active,
      icon: Clock,
      accent: "text-amber-500",
      href: "/tickets?status=OPEN",
    },
    {
      label: "Resolved & Closed",
      value: data.kpis.resolved,
      icon: CheckCircle2,
      accent: "text-emerald-500",
      href: "/tickets?status=RESOLVED",
    },
    {
      label: "Escalated",
      value: data.kpis.escalated,
      icon: AlertTriangle,
      accent: "text-destructive",
      href: "/tickets?isEscalated=true",
    },
    {
      label: "Unassigned",
      value: data.kpis.unassigned,
      icon: UserX,
      accent: "text-primary",
      href: "/tickets?unassigned=true",
    },
  ];

  const statusData = data.byStatus.map((s) => ({
    status: s.status,
    name: STATUS_LABELS[s.status] ?? s.status,
    count: s.count,
  }));

  return (
    <div className="space-y-5">
      {/* Header + Date Range Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            Analytics
          </h1>
          <p className="text-xs text-muted-foreground">
            Click any metric, chart bar/slice, or agent row to drill down into matching tickets.
          </p>
        </div>

        <Select
          value={data.range}
          onValueChange={(v) => handleRangeChange(v as AnalyticsRange)}
        >
          <SelectTrigger className="h-8 w-40 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="7d">Last 7 Days</SelectItem>
            <SelectItem value="30d">Last 30 Days</SelectItem>
            <SelectItem value="all">All Time</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* KPI Row (Clickable Drill-Down) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card
              key={kpi.label}
              onClick={() => router.push(kpi.href)}
              className="cursor-pointer border-border p-4 gap-2 transition-colors hover:border-primary/40 hover:bg-accent/50"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {kpi.label}
                </span>
                <Icon className={`h-4 w-4 ${kpi.accent}`} />
              </div>
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {kpi.value}
              </p>
            </Card>
          );
        })}
      </div>

      {/* Row 1: Daily Trend + AI Sentiment */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="border-border p-0 gap-0 lg:col-span-2">
          <CardHeader className="border-b border-border bg-muted/30 px-4 py-2.5">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide">
              Daily Ticket Trend (Created vs Resolved)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64 p-4">
            {data.dailyTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No ticket trend data for this range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.dailyTrend}
                  className="cursor-pointer"
                  onClick={(state) => {
                    const day = state?.activeLabel;
                    if (typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
                      router.push(`/tickets?from=${day}&to=${day}`);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="created"
                    name="Created"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.18}
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.18}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border p-0 gap-0">
          <CardHeader className="border-b border-border bg-muted/30 px-4 py-2.5">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide">
              AI Sentiment Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64 p-4">
            {data.bySentiment.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No AI sentiment data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.bySentiment}
                    dataKey="count"
                    nameKey="sentiment"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                    className="cursor-pointer"
                    onClick={(_entry, index) => {
                      const item = data.bySentiment[index];
                      if (item?.sentiment) {
                        router.push(`/tickets?aiSentiment=${item.sentiment}`);
                      }
                    }}
                  >
                    {data.bySentiment.map((entry) => (
                      <Cell
                        key={entry.sentiment}
                        fill={SENTIMENT_COLORS[entry.sentiment] ?? "#64748b"}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Status + Department Distribution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border p-0 gap-0">
          <CardHeader className="border-b border-border bg-muted/30 px-4 py-2.5">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide">
              Tickets by Status
            </CardTitle>
          </CardHeader>
          <CardContent className="h-60 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Tickets"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const status = (entry as { payload?: { status?: string } })?.payload?.status;
                    if (status) {
                      router.push(`/tickets?status=${status}`);
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border p-0 gap-0">
          <CardHeader className="border-b border-border bg-muted/30 px-4 py-2.5">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide">
              Tickets by Department
            </CardTitle>
          </CardHeader>
          <CardContent className="h-60 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byDepartment} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={120}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Tickets"
                  fill="#8b5cf6"
                  radius={[0, 4, 4, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const payload = (entry as { payload?: { departmentId?: string | null } })
                      ?.payload;
                    if (payload) {
                      const deptParam = payload.departmentId ?? "NONE";
                      router.push(`/tickets?departmentId=${deptParam}`);
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Agent Workload Leaderboard (Clickable Rows) */}
      <Card className="overflow-hidden border-border p-0 gap-0">
        <CardHeader className="border-b border-border bg-muted/30 px-4 py-2.5">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide">
            Agent &amp; Supervisor Workload
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Name</TableHead>
                  <TableHead className="text-xs">Role</TableHead>
                  <TableHead className="text-xs">Department</TableHead>
                  <TableHead className="text-xs text-right">Assigned</TableHead>
                  <TableHead className="text-xs text-right">Active</TableHead>
                  <TableHead className="text-xs text-right">Resolved</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.agentWorkload.map((a) => (
                  <TableRow
                    key={a.id}
                    onClick={() => router.push(`/tickets?assigneeId=${a.id}`)}
                    className="cursor-pointer transition-colors hover:bg-accent/70 dark:hover:bg-muted/80"
                  >
                    <TableCell className="text-xs font-medium text-foreground">
                      {a.name}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-[10px]">
                        {a.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {a.department}
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums">
                      {a.assigned}
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums text-amber-500">
                      {a.active}
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums text-emerald-500">
                      {a.completed}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
