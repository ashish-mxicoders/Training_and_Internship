"use client";

import { useState } from "react";
import { Bot, Loader2, MessageSquarePlus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { draftReplyAction, summarizeTicketAction } from "@/actions/ticket.action";
import type { TicketDetail } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EscalatedBadge, SentimentBadge } from "./TicketBadges";

interface AIPanelProps {
  ticket: TicketDetail;
  onUseDraftReply: (draft: string) => void;
}

export function AIPanel({ ticket, onUseDraftReply }: AIPanelProps) {
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isDrafting, setIsDrafting] = useState(false);

  async function handleSummarize() {
    setIsSummarizing(true);
    const res = await summarizeTicketAction(ticket.id);
    setIsSummarizing(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success("Thread summary generated");
  }

  async function handleDraftReply() {
    setIsDrafting(true);
    const res = await draftReplyAction(ticket.id);
    setIsDrafting(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    onUseDraftReply(res.aiSuggestedReply);
    toast.success("Draft reply loaded into comment box");
  }

  return (
    <Card className="border-border bg-muted/20">
      <CardHeader className="pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Bot className="h-4 w-4 text-primary" />
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              AI Insights
            </CardTitle>
          </div>
          <Badge variant="secondary" className="text-[10px]">
            {ticket.aiStatus}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        {ticket.aiStatus === "PENDING" && (
          <div className="flex items-center gap-2 rounded border border-border bg-card px-2.5 py-2 text-[11px] text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            Analyzing ticket with Gemini AI...
          </div>
        )}

        {(ticket.aiSentiment || ticket.isEscalated) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ticket.aiSentiment && <SentimentBadge sentiment={ticket.aiSentiment} />}
            {ticket.isEscalated && <EscalatedBadge />}
          </div>
        )}

        {ticket.aiReasoning && (
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {ticket.aiReasoning}
          </p>
        )}

        {ticket.aiSummary && (
          <div className="rounded border border-border bg-card p-2.5 space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Thread Summary
            </span>
            <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-foreground/90">
              {ticket.aiSummary}
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleSummarize}
            disabled={isSummarizing}
            className="h-8 w-full justify-start gap-1.5 text-xs"
          >
            {isSummarizing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-primary" />
            )}
            {ticket.aiSummary ? "Refresh Summary" : "Summarize Thread"}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="gold"
            onClick={handleDraftReply}
            disabled={isDrafting}
            className="h-8 w-full justify-start gap-1.5 text-xs font-medium"
          >
            {isDrafting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <MessageSquarePlus className="h-3.5 w-3.5" />
            )}
            Generate Draft Reply
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
