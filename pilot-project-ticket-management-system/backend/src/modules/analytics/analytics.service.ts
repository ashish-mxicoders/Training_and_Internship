import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AnalyticsRange } from "./analytics.schema.js";

function getStartDate(range: AnalyticsRange): Date | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : 30;
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - (days - 1));
  return date;
}

export async function getAnalyticsOverview(range: AnalyticsRange) {
  const startDate = getStartDate(range);

  const baseWhere: Prisma.TicketWhereInput = {
    deletedAt: null,
    ...(startDate ? { createdAt: { gte: startDate } } : {}),
  };

  const [
    total,
    escalated,
    unassigned,
    statusGroups,
    priorityGroups,
    sentimentGroups,
    departmentGroups,
    departments,
    recentTickets,
    agents,
  ] = await Promise.all([
    prisma.ticket.count({ where: baseWhere }),
    prisma.ticket.count({ where: { ...baseWhere, isEscalated: true } }),
    prisma.ticket.count({ where: { ...baseWhere, assigneeId: null } }),
    prisma.ticket.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
    }),
    prisma.ticket.groupBy({
      by: ["priority"],
      where: baseWhere,
      _count: { _all: true },
    }),
    prisma.ticket.groupBy({
      by: ["aiSentiment"],
      where: { ...baseWhere, aiSentiment: { not: null } },
      _count: { _all: true },
    }),
    prisma.ticket.groupBy({
      by: ["departmentId"],
      where: baseWhere,
      _count: { _all: true },
    }),
    prisma.department.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.ticket.findMany({
      where: baseWhere,
      select: { createdAt: true, status: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.user.findMany({
      where: { isActive: true, role: { in: ["AGENT", "SUPERVISOR"] } },
      select: {
        id: true,
        name: true,
        role: true,
        department: { select: { name: true } },
        assignedTickets: {
          where: baseWhere,
          select: { status: true },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  // 1. Status counts map
  const statusMap = new Map(statusGroups.map((s) => [s.status, s._count._all]));
  const open = statusMap.get("OPEN") ?? 0;
  const inProgress = statusMap.get("IN_PROGRESS") ?? 0;
  const waiting = statusMap.get("WAITING_ON_CUSTOMER") ?? 0;
  const resolved = statusMap.get("RESOLVED") ?? 0;
  const closed = statusMap.get("CLOSED") ?? 0;

  // 2. Department breakdown (with names)
  const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));
  const byDepartment = departmentGroups
    .map((g) => ({
      departmentId: g.departmentId,
      department: g.departmentId
        ? (deptNameMap.get(g.departmentId) ?? "Unknown")
        : "Unassigned",
      count: g._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  // 3. Daily trend (YYYY-MM-DD)
  const trendMap = new Map<string, { created: number; resolved: number }>();
  for (const t of recentTickets) {
    const day = t.createdAt.toISOString().slice(0, 10);
    const entry = trendMap.get(day) ?? { created: 0, resolved: 0 };
    entry.created += 1;
    if (t.status === "RESOLVED" || t.status === "CLOSED") {
      entry.resolved += 1;
    }
    trendMap.set(day, entry);
  }
  const dailyTrend = Array.from(trendMap.entries()).map(([date, counts]) => ({
    date,
    ...counts,
  }));

  // 4. Agent workload leaderboard
  const agentWorkload = agents
    .map((a) => {
      const assigned = a.assignedTickets.length;
      const completed = a.assignedTickets.filter(
        (t) => t.status === "RESOLVED" || t.status === "CLOSED"
      ).length;
      return {
        id: a.id,
        name: a.name,
        role: a.role,
        department: a.department?.name ?? "Unassigned",
        assigned,
        active: assigned - completed,
        completed,
      };
    })
    .sort((a, b) => b.assigned - a.assigned);

  return {
    range,
    kpis: {
      total,
      active: open + inProgress + waiting,
      resolved: resolved + closed,
      escalated,
      unassigned,
    },
    byStatus: statusGroups.map((g) => ({ status: g.status, count: g._count._all })),
    byPriority: priorityGroups.map((g) => ({ priority: g.priority, count: g._count._all })),
    bySentiment: sentimentGroups.map((g) => ({
      sentiment: g.aiSentiment!,
      count: g._count._all,
    })),
    byDepartment,
    dailyTrend,
    agentWorkload,
  };
}