import { format } from "date-fns";
import { History } from "lucide-react";
import type { AuditLog } from "@/types";

const ACTION_LABELS: Record<AuditLog["action"], string> = {
  TICKET_CREATED: "created this ticket",
  STATUS_CHANGED: "changed status",
  PRIORITY_CHANGED: "changed priority",
  ASSIGNED: "updated assignee",
  DEPARTMENT_CHANGED: "changed department",
  AI_TRIAGED: "auto-triaged via AI",
  ESCALATED: "escalated ticket",
};

export function TicketAuditHistory({ logs }: { logs: AuditLog[] }) {
  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded border border-dashed border-border py-8 text-center">
        <History className="mb-1.5 h-6 w-6 text-muted-foreground/60" />
        <p className="text-xs text-muted-foreground">
          No activity recorded yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {logs.map((log) => (
        <div
          key={log.id}
          className="flex items-start justify-between gap-3 rounded border border-border bg-card px-3 py-2 text-xs"
        >
          <div>
            <span className="font-semibold text-foreground">
              {log.actor.name}
            </span>{" "}
            <span className="text-muted-foreground">
              {ACTION_LABELS[log.action]}
            </span>{" "}
            {log.oldValue && log.newValue && (
              <span>
                from{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                  {log.oldValue}
                </code>{" "}
                to{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-[11px] font-medium">
                  {log.newValue}
                </code>
              </span>
            )}
          </div>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
            {format(new Date(log.createdAt), "dd MMM, HH:mm")}
          </span>
        </div>
      ))}
    </div>
  );
}
