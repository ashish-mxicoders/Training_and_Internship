import type { Priority, Role, Sentiment, TicketStatus } from "@/types";
import { Badge } from "@/components/ui/badge";

const STATUS_STYLES: Record<
  TicketStatus,
  { label: string; className: string }
> = {
  OPEN: {
    label: "Open",
    className:
      "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className:
      "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  WAITING_ON_CUSTOMER: {
    label: "Waiting",
    className:
      "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  },
  RESOLVED: {
    label: "Resolved",
    className:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  CLOSED: {
    label: "Closed",
    className: "bg-muted text-muted-foreground border-border",
  },
};

const PRIORITY_STYLES: Record<Priority, { label: string; className: string }> =
  {
    LOW: {
      label: "Low",
      className:
        "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
    },
    MEDIUM: {
      label: "Medium",
      className:
        "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
    },
    HIGH: {
      label: "High",
      className:
        "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
    },
    URGENT: {
      label: "Urgent",
      className:
        "bg-destructive/10 text-destructive border-destructive/30 font-semibold",
    },
  };

export function StatusBadge({ status }: { status: TicketStatus }) {
  const cfg = STATUS_STYLES[status];
  return (
    <Badge
      variant="outline"
      className={`rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${cfg.className}`}
    >
      {cfg.label}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const cfg = PRIORITY_STYLES[priority];
  return (
    <Badge
      variant="outline"
      className={`text-[11px] font-medium ${cfg.className}`}
    >
      {cfg.label}
    </Badge>
  );
}

const SENTIMENT_STYLES: Record<Sentiment, { label: string; className: string }> = {
  POSITIVE: {
    label: "Positive",
    className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  NEUTRAL: {
    label: "Neutral",
    className: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
  },
  NEGATIVE: {
    label: "Negative",
    className: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
  },
  ANGRY: {
    label: "Angry",
    className: "bg-destructive/15 text-destructive border-destructive/30 font-semibold",
  },
};

export function SentimentBadge({ sentiment }: { sentiment: Sentiment }) {
  const cfg = SENTIMENT_STYLES[sentiment];
  return (
    <Badge variant="outline" className={`text-[11px] font-medium ${cfg.className}`}>
      {cfg.label}
    </Badge>
  );
}

const ESCALATED_ROLE_LABELS: Record<Role, string> = {
  USER: "User",
  AGENT: "Agent",
  SUPERVISOR: "Supervisor",
  ADMIN: "Admin",
};

export function EscalatedBadge({ toRole }: { toRole?: Role | null }) {
  return (
    <Badge
      variant="destructive"
      className="rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
    >
      {toRole ? `Escalated → ${ESCALATED_ROLE_LABELS[toRole]}` : "Escalated"}
    </Badge>
  );
}
