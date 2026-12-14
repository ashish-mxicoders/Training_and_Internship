"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowLeft, Bot, History, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { updateTicketAction } from "@/actions/ticket.action";
import type {
  Department,
  Priority,
  Role,
  StaffMember,
  TicketDetail,
  TicketStatus,
} from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PriorityBadge, StatusBadge } from "./TicketBadges";
import { TicketAuditHistory } from "./TicketAuditHistory";
import { TicketComments } from "./TicketComments";

interface TicketDetailViewProps {
  ticket: TicketDetail;
  departments: Department[];
  staff: StaffMember[];
  currentUserId: string;
  userRole: Role;
}

export function TicketDetailView({
  ticket,
  departments,
  staff,
  currentUserId,
  userRole,
}: TicketDetailViewProps) {
  const isStaff = userRole !== "USER";
  const isLeadOrAdmin = userRole === "SUPERVISOR" || userRole === "ADMIN";
  const [isUpdating, setIsUpdating] = useState(false);
  const [activePanel, setActivePanel] = useState<
    "description" | "comments" | "history"
  >("description");

  function togglePanel(panel: "comments" | "history") {
    setActivePanel((prev) => (prev === panel ? "description" : panel));
  }

  const trackTranslate =
    activePanel === "description"
      ? "translate-x-0"
      : activePanel === "comments"
        ? "-translate-x-1/3"
        : "-translate-x-2/3";

  async function handleFieldUpdate(patch: {
    status?: TicketStatus;
    priority?: Priority;
    assigneeId?: string | null;
    departmentId?: string | null;
  }) {
    setIsUpdating(true);

    try {
      const res = await updateTicketAction(ticket.id, patch);

      if (!res.success) {
        toast.error(res.error);
        return;
      }

      toast.success("Ticket updated");
    } catch {
      toast.error("Something went wrong");
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <div className="space-y-4 pb-16">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link
          href="/tickets"
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Tickets
        </Link>
        <span>/</span>
        <span className="font-mono font-semibold text-foreground">
          TKT-{ticket.ticketNumber}
        </span>
      </div>

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        {/* Left Column: Title + Slide Toggle Buttons + Sliding Content Viewport */}
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {ticket.title}
            </h1>

            <div className="flex shrink-0 items-center gap-2">
              {activePanel !== "description" && (
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => setActivePanel("description")}
                  title="Back to Description"
                  aria-label="Back to Description"
                  className="h-8 w-8"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant={activePanel === "comments" ? "gold" : "outline"}
                onClick={() => togglePanel("comments")}
                className="h-8 gap-1.5 text-xs font-medium"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Comments ({ticket.comments.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={activePanel === "history" ? "gold" : "outline"}
                onClick={() => togglePanel("history")}
                className="h-8 gap-1.5 text-xs font-medium"
              >
                <History className="h-3.5 w-3.5" />
                Audit Log ({ticket.auditLogs.length})
              </Button>
            </div>
          </div>

          {/* Sliding 3-panel track: Description <-> Comments <-> Audit Log */}
          <div className="overflow-hidden">
            <div
              className={`flex w-[300%] items-start transition-transform duration-300 ease-in-out ${trackTranslate}`}
            >
              {/* Panel 1: Description */}
              <div className="w-1/3 shrink-0 pr-0.5">
                <Card className="border-border">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Description
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="min-h-[220px] max-h-[160vh] overflow-y-auto pb-6">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                      {ticket.description}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Panel 2: Comments */}
              <div className="w-1/3 shrink-0 px-0.5 max-h-[160vh] overflow-y-auto pb-4">
                <TicketComments
                  ticketId={ticket.id}
                  comments={ticket.comments}
                  userRole={userRole}
                />
              </div>

              {/* Panel 3: Audit Log */}
              <div className="w-1/3 shrink-0 pl-0.5 max-h-[160vh] overflow-y-auto pb-4">
                <TicketAuditHistory logs={ticket.auditLogs} />
              </div>
            </div>
          </div>
        </div>

        {/* Right Context Panel: Metadata + AI Slot */}
        <div className="space-y-4">
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5 text-xs">
              {/* Status */}
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Status
                </Label>
                {isStaff ? (
                  <Select
                    value={ticket.status}
                    disabled={isUpdating}
                    onValueChange={(v) =>
                      handleFieldUpdate({ status: v as TicketStatus })
                    }
                  >
                    <SelectTrigger className="w-full data-[size=default]:h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="OPEN">Open</SelectItem>
                      <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                      <SelectItem value="WAITING_ON_CUSTOMER">
                        Waiting on Customer
                      </SelectItem>
                      <SelectItem value="RESOLVED">Resolved</SelectItem>
                      <SelectItem value="CLOSED">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <div>
                    <StatusBadge status={ticket.status} />
                  </div>
                )}
              </div>

              {/* Priority */}
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Priority
                </Label>
                {isStaff ? (
                  <Select
                    value={ticket.priority}
                    disabled={isUpdating}
                    onValueChange={(v) =>
                      handleFieldUpdate({ priority: v as Priority })
                    }
                  >
                    <SelectTrigger className="w-full data-[size=default]:h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="LOW">Low</SelectItem>
                      <SelectItem value="MEDIUM">Medium</SelectItem>
                      <SelectItem value="HIGH">High</SelectItem>
                      <SelectItem value="URGENT">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <div>
                    <PriorityBadge priority={ticket.priority} />
                  </div>
                )}
              </div>

              {/* Assignee (Supervisor/Admin kisi ko bhi assign kar sakte hain; Agent sirf khud claim/unassign kare) */}
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Assignee
                </Label>
                {isStaff ? (
                  <Select
                    value={ticket.assigneeId ?? "UNASSIGNED"}
                    disabled={isUpdating}
                    onValueChange={(v) =>
                      handleFieldUpdate({
                        assigneeId: v === "UNASSIGNED" ? null : v,
                      })
                    }
                  >
                    <SelectTrigger className="w-full data-[size=default]:h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                      {isLeadOrAdmin ? (
                        staff.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} ({s.role})
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value={currentUserId}>
                          Assign to me
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="font-medium text-foreground">
                    {ticket.assignee?.name ?? "Unassigned"}
                  </p>
                )}
              </div>

              {/* Department */}
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Department
                </Label>
                {isLeadOrAdmin ? (
                  <Select
                    value={ticket.departmentId ?? "NONE"}
                    disabled={isUpdating}
                    onValueChange={(v) =>
                      handleFieldUpdate({
                        departmentId: v === "NONE" ? null : v,
                      })
                    }
                  >
                    <SelectTrigger className="w-full data-[size=default]:h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="NONE">Unassigned</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="font-medium text-foreground">
                    {ticket.department?.name ?? "Unassigned"}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground">
                <div className="flex justify-between gap-2">
                  <span>Created By</span>
                  <span className="font-medium text-foreground truncate">
                    {ticket.creator.name}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Assignee</span>
                  <span className="font-medium text-foreground truncate">
                    {ticket.assignee?.name ?? "Unassigned"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Created</span>
                  <span className="tabular-nums">
                    {format(new Date(ticket.createdAt), "dd MMM yyyy, HH:mm")}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Updated</span>
                  <span className="tabular-nums">
                    {format(new Date(ticket.updatedAt), "dd MMM yyyy, HH:mm")}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Slice 4 AI Panel Placeholder */}
          <Card className="border-dashed border-border bg-muted/20">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Bot className="h-4 w-4 text-primary" />
                  <CardTitle className="text-xs font-semibold">
                    AI Insights
                  </CardTitle>
                </div>
                <Badge variant="secondary" className="text-[10px]">
                  Slice 4
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="text-[11px] text-muted-foreground">
              Automated Gemini sentiment analysis, thread summary, and draft
              replies will appear here.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
