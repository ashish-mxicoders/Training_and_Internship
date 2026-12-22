"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteTicketAction,
  closeTicketAction,
  escalateTicketAction,
  summarizeTicketAction,
  updateTicketAction,
} from "@/actions/ticket.action";
import type {
  Department,
  Priority,
  Role,
  StaffMember,
  TicketDetail,
  TicketStatus,
} from "@/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import { AIPanel } from "./AIPanel";
import { AutoRefreshPending } from "./AutoRefreshPending";
import { EscalatedBadge, StatusBadge } from "./TicketBadges";
import { TicketComments } from "./TicketComments";

function renderFormattedLine(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold text-foreground">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function FormattedSummary({ text }: { text: string }) {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const bullets = lines.filter((l) => /^[-*•]\s+/.test(l));

  if (bullets.length === lines.length && bullets.length > 0) {
    return (
      <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
        {bullets.map((line, i) => (
          <li key={i}>{renderFormattedLine(line.replace(/^[-*•]\s+/, ""))}</li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
      {lines.map((line, i) => (
        <p key={i}>{renderFormattedLine(line.replace(/^[-*•]\s+/, ""))}</p>
      ))}
    </div>
  );
}

interface TicketDetailViewProps {
  ticket: TicketDetail;
  departments: Department[];
  staff: StaffMember[];
  currentUserId: string;
  userRole: Role;
  // Server-rendered static slots (Composition Pattern: 0 client JS for Description & Audit History)
  descriptionSlot: React.ReactNode;
  historySlot: React.ReactNode;
}

export function TicketDetailView({
  ticket,
  departments,
  staff,
  currentUserId,
  userRole,
  descriptionSlot,
  historySlot,
}: TicketDetailViewProps) {
  const router = useRouter();
  const isStaff = userRole !== "USER";
  const isLeadOrAdmin = userRole === "SUPERVISOR" || userRole === "ADMIN";
  const isClosed = ticket.status === "CLOSED";
  const isEscalationLocked =
    (userRole === "AGENT" &&
      (ticket.escalatedToRole === "SUPERVISOR" || ticket.escalatedToRole === "ADMIN")) ||
    (userRole === "SUPERVISOR" && ticket.escalatedToRole === "ADMIN");
  const isEditLocked = isClosed || isEscalationLocked;
  const escalationLockMsg = isEscalationLocked
    ? `Escalated to ${ticket.escalatedToRole} — locked until reassigned back.`
    : null;
  const [isUpdating, setIsUpdating] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isEscalating, setIsEscalating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);

  const canEscalate =
    !isEditLocked &&
    ((userRole === "AGENT" && !ticket.escalatedToRole) ||
      (userRole === "SUPERVISOR" && ticket.escalatedToRole !== "ADMIN"));
  const escalateLabel =
    userRole === "AGENT" ? "Escalate to Supervisor" : "Escalate to Admin";
  const [summaryExpanded, setSummaryExpanded] = useState(Boolean(ticket.aiSummary));
  const [draftText, setDraftText] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<
    "description" | "comments" | "history"
  >("description");

  async function handleSummaryBarClick() {
    if (!ticket.aiSummary) {
      setIsSummarizing(true);
      const res = await summarizeTicketAction(ticket.id);
      setIsSummarizing(false);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setSummaryExpanded(true);
      toast.success("AI summary generated");
      return;
    }
    setSummaryExpanded((prev) => !prev);
  }

  async function handleRefreshSummary(e: React.MouseEvent) {
    e.stopPropagation();
    setIsSummarizing(true);
    const res = await summarizeTicketAction(ticket.id);
    setIsSummarizing(false);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    setSummaryExpanded(true);
    toast.success("AI summary refreshed");
  }

  async function handleEscalate() {
    setIsEscalating(true);
    try {
      const res = await escalateTicketAction(ticket.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        userRole === "AGENT"
          ? "Ticket escalated to Supervisor"
          : "Ticket escalated to Admin"
      );
    } finally {
      setIsEscalating(false);
    }
  }

  async function handleCloseTicket() {
    setIsClosing(true);
    try {
      const res = await closeTicketAction(ticket.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Ticket closed");
    } finally {
      setIsClosing(false);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    try {
      const res = await deleteTicketAction(ticket.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.scope === "USER"
          ? "Ticket removed from your dashboard"
          : "Ticket deleted"
      );
      router.push("/tickets");
    } finally {
      setIsDeleting(false);
    }
  }

  function togglePanel(panel: "comments" | "history") {
    setActivePanel((prev) => (prev === panel ? "description" : panel));
  }

  const panelIndex =
    activePanel === "description" ? 0 : activePanel === "comments" ? 1 : 2;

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
      <AutoRefreshPending hasPending={ticket.aiStatus === "PENDING"} />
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

      {/* 2-Column Layout: minmax(0,1fr) prevents sliding track from expanding grid column */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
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
              {isStaff && (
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
              )}
            </div>
          </div>

          {/* Sliding 3-panel viewport: each panel is w-full shrink-0, track translates -0% / -100% / -200% */}
          <div className="w-full overflow-hidden">
            <div
              className="flex w-full items-start transition-transform duration-300 ease-in-out"
              style={{ transform: `translateX(-${panelIndex * 100}%)` }}
            >
              {/* Panel 1: Expandable Gold AI Summary Bar + Description */}
              <div className="w-full shrink-0 space-y-3">
                {isStaff && (
                  <div className="overflow-hidden rounded-md border border-primary/25 border-l-3 border-l-primary bg-primary/[0.04] text-foreground transition-all duration-300 dark:bg-primary/[0.08]">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={handleSummaryBarClick}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") handleSummaryBarClick();
                      }}
                      className="flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 select-none hover:bg-primary/[0.06] focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/50"
                    >
                      <div className="flex items-center gap-2">
                        {isSummarizing ? (
                          <Loader2 className="h-4 w-4 animate-spin shrink-0 text-primary" />
                        ) : (
                          <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                        )}
                        <span className="text-[13px] font-medium tracking-tight text-foreground">
                          {isSummarizing
                            ? "Generating AI summary..."
                            : ticket.aiSummary
                              ? "AI Ticket Summary"
                              : "Generate AI Summary for this ticket"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        {ticket.aiSummary && (
                          <button
                            type="button"
                            onClick={handleRefreshSummary}
                            disabled={isSummarizing}
                            title="Refresh AI Summary"
                            aria-label="Refresh AI Summary"
                            className="rounded p-1 transition-colors hover:bg-primary/10 hover:text-primary"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {ticket.aiSummary &&
                          (summaryExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          ))}
                      </div>
                    </div>

                    {ticket.aiSummary && summaryExpanded && (
                      <div className="border-t border-primary/15 px-3.5 py-3">
                        <FormattedSummary text={ticket.aiSummary} />
                      </div>
                    )}
                  </div>
                )}

                {descriptionSlot}
              </div>

              {/* Panel 2: Comments */}
              <div className="w-full shrink-0 max-h-[160vh] overflow-y-auto pb-4">
                <TicketComments
                  ticketId={ticket.id}
                  comments={ticket.comments}
                  userRole={userRole}
                  isClosed={isClosed}
                  lockedMessage={isClosed ? null : escalationLockMsg}
                  draftText={draftText}
                  onDraftConsumed={() => setDraftText(null)}
                />
              </div>

              {/* Panel 3: Audit Log (Staff only) */}
              {isStaff && (
                <div className="w-full shrink-0 max-h-[160vh] overflow-y-auto pb-4">
                  {historySlot}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Context Panel: Compact Jira-style 2-Column Metadata + AI Card */}
        <div className="space-y-4">
          <Card className="overflow-hidden border-border p-0 gap-0">
            <CardHeader className="border-b border-border bg-muted/30 px-4 py-2.5">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-foreground">
                Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 text-xs">
              <div className="grid grid-cols-[96px_1fr] items-center gap-x-3 gap-y-3">
                {/* Status */}
                <Label className="text-[11px] font-medium text-muted-foreground">
                  Status
                </Label>
                {isStaff ? (
                  <Select
                    value={ticket.status}
                    disabled={isUpdating || isEditLocked}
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

                {/* Priority & Assignee: Sirf Support Staff ke liye */}
                {isStaff && (
                  <>
                    <Label className="text-[11px] font-medium text-muted-foreground">
                      Priority
                    </Label>
                    <Select
                      value={ticket.priority}
                      disabled={isUpdating || isEditLocked}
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

                    <Label className="text-[11px] font-medium text-muted-foreground">
                      Assignee
                    </Label>
                    <Select
                      value={ticket.assigneeId ?? "UNASSIGNED"}
                      disabled={isUpdating || isEditLocked}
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
                  </>
                )}

                {/* Department */}
                <Label className="text-[11px] font-medium text-muted-foreground">
                  Department
                </Label>
                {isLeadOrAdmin ? (
                  <Select
                    value={ticket.departmentId ?? "NONE"}
                    disabled={isUpdating || isEditLocked}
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

              <div className="mt-4 space-y-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
                <div className="flex justify-between gap-2">
                  <span>Created By</span>
                  <span className="font-medium text-foreground truncate">
                    {ticket.creator.name}
                  </span>
                </div>
                {isStaff && (
                  <div className="flex justify-between gap-2">
                    <span>Assignee</span>
                    <span className="font-medium text-foreground truncate">
                      {ticket.assignee?.name ?? "Unassigned"}
                    </span>
                  </div>
                )}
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

              {(isClosed || isEscalationLocked || (isStaff && ticket.isEscalated) || canEscalate) && (
                <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
                  {isClosed && (
                    <div className="flex items-center gap-1.5 rounded bg-muted/50 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                      <Lock className="h-3 w-3 shrink-0" />
                      <span>Closed — updates &amp; replies locked.</span>
                    </div>
                  )}
                  {isEscalationLocked && !isClosed && (
                    <div className="flex items-center gap-1.5 rounded border border-destructive/20 bg-destructive/5 px-2.5 py-1.5 text-[11px] text-destructive">
                      <Lock className="h-3 w-3 shrink-0" />
                      <span>{escalationLockMsg}</span>
                    </div>
                  )}
                  {isStaff && ticket.isEscalated && (
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Escalation</span>
                      <EscalatedBadge toRole={ticket.escalatedToRole} />
                    </div>
                  )}
                  {canEscalate && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isEscalating}
                      onClick={handleEscalate}
                      className="h-8 w-full justify-center gap-1.5 border-destructive/30 text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      {isEscalating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {isEscalating ? "Escalating..." : escalateLabel}
                    </Button>
                  )}
                </div>
              )}

              {!isEscalationLocked && (
                <div className="mt-4 space-y-2 border-t border-border pt-3">
                  {!isClosed && (
                    <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isClosing}
                        className="h-8 w-full justify-center gap-1.5 text-xs font-medium"
                      >
                        {isClosing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        {isClosing ? "Closing..." : "Close Ticket"}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Close this ticket?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Once closed, no further replies or updates can be made to this ticket.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>No</AlertDialogCancel>
                        <AlertDialogAction onClick={handleCloseTicket}>
                          Yes
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}

                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={isDeleting}
                      onClick={handleDelete}
                      className="h-8 flex-1 gap-1.5 text-xs"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      {isDeleting ? "Deleting..." : "Confirm Delete"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isDeleting}
                      onClick={() => setConfirmDelete(false)}
                      className="h-8 text-xs"
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                    className="h-8 w-full justify-center gap-1.5 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Ticket
                  </Button>
                )}
              </div>
              )}
            </CardContent>
          </Card>

          {/* AI Insights Panel (Sirf Support Staff ke liye) */}
          {isStaff && <AIPanel ticket={ticket} />}
        </div>
      </div>
    </div>
  );
}
