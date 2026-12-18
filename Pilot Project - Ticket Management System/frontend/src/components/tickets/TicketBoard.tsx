"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { updateTicketAction } from "@/actions/ticket.action";
import type { Role, Ticket, TicketStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EscalatedBadge, PriorityBadge, SentimentBadge } from "./TicketBadges";

const COLUMNS: { status: TicketStatus; label: string }[] = [
  { status: "OPEN", label: "Open" },
  { status: "IN_PROGRESS", label: "In Progress" },
  { status: "WAITING_ON_CUSTOMER", label: "Waiting" },
  { status: "RESOLVED", label: "Resolved" },
  { status: "CLOSED", label: "Closed" },
];

interface TicketBoardProps {
  tickets: Ticket[];
  userRole: Role;
}

export function TicketBoard({ tickets, userRole }: TicketBoardProps) {
  const canEditStatus = userRole !== "USER";
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TicketStatus | null>(null);

  async function handleStatusChange(
    ticketId: string,
    nextStatus: TicketStatus,
  ) {
    setUpdatingId(ticketId);
    const res = await updateTicketAction(ticketId, { status: nextStatus });
    setUpdatingId(null);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `TKT-${res.ticket.ticketNumber} moved to ${nextStatus.replaceAll("_", " ")}`,
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {COLUMNS.map((col) => {
        const colTickets = tickets.filter((t) => t.status === col.status);
        const isDropTarget = dragOverCol === col.status;

        return (
          <div
            key={col.status}
            onDragOver={(e) => {
              if (!canEditStatus) return;
              e.preventDefault();
              setDragOverCol(col.status);
            }}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={async (e) => {
              if (!canEditStatus) return;
              e.preventDefault();
              setDragOverCol(null);
              const ticketId = e.dataTransfer.getData("text/plain");
              const dropped = tickets.find((t) => t.id === ticketId);
              if (dropped && dropped.status !== col.status) {
                await handleStatusChange(ticketId, col.status);
              }
            }}
            className={`flex min-h-[320px] flex-col rounded border bg-muted/30 p-2.5 transition-colors ${
              isDropTarget ? "border-primary bg-accent/40" : "border-border"
            }`}
          >
            {/* Column Header */}
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {col.label}
              </span>
              <Badge
                variant="secondary"
                className="h-5 px-1.5 text-[11px] tabular-nums"
              >
                {colTickets.length}
              </Badge>
            </div>

            {/* Cards */}
            <div className="flex flex-1 flex-col gap-2">
              {colTickets.map((t) => (
                <div
                  key={t.id}
                  draggable={canEditStatus}
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", t.id)
                  }
                  className={`rounded border border-border bg-card p-2.5 shadow-2xs space-y-2 ${
                    canEditStatus ? "cursor-grab active:cursor-grabbing" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/tickets/${t.id}`}
                      className="font-mono text-[11px] font-medium text-muted-foreground hover:text-primary hover:underline"
                    >
                      TKT-{t.ticketNumber}
                    </Link>
                    {canEditStatus && <PriorityBadge priority={t.priority} />}
                  </div>

                  <Link
                    href={`/tickets/${t.id}`}
                    className="block line-clamp-2 text-xs font-medium text-foreground hover:text-primary"
                  >
                    {t.title}
                  </Link>

                  {canEditStatus && (t.aiSentiment || t.isEscalated) && (
                    <div className="flex flex-wrap items-center gap-1">
                      {t.aiSentiment && <SentimentBadge sentiment={t.aiSentiment} />}
                      {t.isEscalated && <EscalatedBadge />}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                    <span className="truncate text-[11px] text-muted-foreground">
                      {canEditStatus
                        ? (t.assignee?.name ?? t.department?.name ?? "Unassigned")
                        : (t.department?.name ?? "General")}
                    </span>

                    {canEditStatus && (
                      <Select
                        value={t.status}
                        disabled={updatingId === t.id}
                        onValueChange={(v) =>
                          handleStatusChange(t.id, v as TicketStatus)
                        }
                      >
                        <SelectTrigger className="h-6 w-24 px-1.5 text-[10px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {COLUMNS.map((c) => (
                            <SelectItem
                              key={c.status}
                              value={c.status}
                              className="text-xs"
                            >
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
