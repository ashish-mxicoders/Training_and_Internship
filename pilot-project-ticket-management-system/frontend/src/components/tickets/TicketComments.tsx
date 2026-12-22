"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Loader2, Lock, MessageSquare, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { addCommentAction, draftReplyAction } from "@/actions/ticket.action";
import type { Role, TicketComment } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface TicketCommentsProps {
  ticketId: string;
  comments: TicketComment[];
  userRole: Role;
  isClosed?: boolean;
  lockedMessage?: string | null;
  draftText?: string | null;
  onDraftConsumed?: () => void;
}

export function TicketComments({
  ticketId,
  comments,
  userRole,
  isClosed = false,
  lockedMessage = null,
  draftText,
  onDraftConsumed,
}: TicketCommentsProps) {
  const isStaff = userRole !== "USER";
  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isDrafting, setIsDrafting] = useState(false);

  async function handleDraftReply() {
    setIsDrafting(true);
    const res = await draftReplyAction(ticketId);
    setIsDrafting(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    setIsInternal(false);
    setBody(res.aiSuggestedReply);
    toast.success("AI reply drafted");
  }

  // Jab AIPanel se "Generate Draft Reply" aaye toh Public Reply box me fill kar do
  useEffect(() => {
    if (!draftText) return;
    const frameId = requestAnimationFrame(() => {
      setIsInternal(false);
      setBody(draftText);
      onDraftConsumed?.();
    });
    return () => cancelAnimationFrame(frameId);
  }, [draftText, onDraftConsumed]);

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!body.trim()) return;

    setIsSending(true);
    const res = await addCommentAction(
      ticketId,
      body.trim(),
      isStaff ? isInternal : false,
    );
    setIsSending(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }

    setBody("");
    toast.success(isInternal ? "Internal note added" : "Reply posted");
  }

  return (
    <div className="space-y-4">
      {/* Comment Thread */}
      {comments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded border border-dashed border-border py-8 text-center">
          <MessageSquare className="mb-1.5 h-6 w-6 text-muted-foreground/60" />
          <p className="text-xs text-muted-foreground">
            No comments yet. Start the conversation below.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {comments.map((c) => (
            <div
              key={c.id}
              className={`rounded border p-3 space-y-1.5 ${
                c.isInternal
                  ? "border-amber-500/30 bg-amber-500/5"
                  : "border-border bg-card"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {c.author.name}
                  </span>
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-1.5 py-0"
                  >
                    {c.author.role}
                  </Badge>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {format(new Date(c.createdAt), "dd MMM yyyy, HH:mm")}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                {c.body}
              </p>
              {c.isInternal && (
                <div className="flex justify-end pt-1">
                  <div
                    className="group/lock relative inline-flex items-center justify-center rounded-[3px] bg-[var(--gold)] p-1.5 text-[var(--gold-foreground)] shadow-2xs"
                    aria-label="Internal Note"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span className="pointer-events-none absolute bottom-full right-0 mb-1.5 hidden whitespace-nowrap rounded-[3px] border border-border bg-popover px-2 py-0.5 text-[10px] font-medium text-popover-foreground shadow-md group-hover/lock:block">
                      Internal Note
                    </span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reply Composer (locked when ticket is CLOSED or escalated above user role) */}
      {isClosed || lockedMessage ? (
        <div className="flex items-center gap-2 rounded border border-border bg-muted/40 px-3.5 py-3 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>{lockedMessage ?? "This ticket is closed. Replies are disabled."}</span>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded border border-border bg-card p-3 space-y-2.5"
        >
        {isStaff && (
          <div className="flex items-center gap-1.5 border-b border-border pb-2">
            <Button
              type="button"
              size="xs"
              variant={!isInternal ? "secondary" : "ghost"}
              onClick={() => setIsInternal(false)}
              className="text-xs"
            >
              Public Reply
            </Button>
            <Button
              type="button"
              size="xs"
              variant={isInternal ? "secondary" : "ghost"}
              onClick={() => setIsInternal(true)}
              className={`gap-1 text-xs ${
                isInternal ? "text-amber-600 dark:text-amber-400" : ""
              }`}
            >
              <Lock className="h-3 w-3" />
              Internal Note
            </Button>
          </div>
        )}

        <Textarea
          placeholder={
            isInternal
              ? "Write a private note (only visible to support staff)..."
              : "Write a reply to the customer..."
          }
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          required
          className="text-xs resize-none min-h-20 max-h-44 overflow-y-auto"
        />

        <div className="flex items-center justify-between gap-2">
          {isStaff ? (
            <div className="group/draft relative">
              <Button
                type="button"
                size="icon"
                variant="gold"
                onClick={handleDraftReply}
                disabled={isDrafting || isSending}
                aria-label="Generate AI Reply"
                className="h-8 w-8 rounded-[3px]"
              >
                {isDrafting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
              </Button>
              <span className="pointer-events-none absolute bottom-full left-0 mb-1.5 hidden whitespace-nowrap rounded-[3px] border border-border bg-popover px-2 py-0.5 text-[10px] font-medium text-popover-foreground shadow-md group-hover/draft:block">
                Generate AI Reply
              </span>
            </div>
          ) : (
            <span />
          )}

          <Button
            type="submit"
            size="sm"
            disabled={isSending || !body.trim()}
            className="h-8 gap-1.5 text-xs"
          >
            {isSending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {isInternal ? "Save Note" : "Send Reply"}
          </Button>
        </div>
      </form>
      )}
    </div>
  );
}
