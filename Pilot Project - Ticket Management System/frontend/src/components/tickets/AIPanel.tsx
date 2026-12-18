"use client";

import { useState } from "react";
import { Bot, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { retryTriageAction } from "@/actions/ticket.action";
import type { TicketDetail } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EscalatedBadge, SentimentBadge } from "./TicketBadges";

interface AIPanelProps {
  ticket: TicketDetail;
}

export function AIPanel({ ticket }: AIPanelProps) {
  const [isRetrying, setIsRetrying] = useState(false);

  async function handleRetry() {
    setIsRetrying(true);
    const res = await retryTriageAction(ticket.id);
    setIsRetrying(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success("AI triage queued for retry");
  }

  const showRetry = ticket.aiStatus !== "COMPLETED";

  return (
    <Card className="overflow-hidden border-border p-0 gap-0">
      <CardHeader className="flex flex-row items-center justify-between border-b border-border bg-muted/30 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <Bot className="h-4 w-4 text-primary" />
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-foreground">
            AI Triage
          </CardTitle>
        </div>
        <Badge
          variant={ticket.aiStatus === "FAILED" ? "destructive" : "outline"}
          className="rounded-[3px] px-1.5 py-0 text-[10px] font-medium uppercase tracking-wider"
        >
          {ticket.aiStatus}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-2.5 p-4 text-xs">
        {ticket.aiStatus === "PENDING" && (
          <div className="flex items-center gap-2 rounded border border-primary/20 bg-primary/5 px-3 py-2 text-[11px] text-primary">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            Analyzing ticket with Gemini AI...
          </div>
        )}

        {(ticket.aiSentiment || ticket.isEscalated || ticket.aiReasoning) ? (
          <div className="space-y-2 rounded border border-border/80 bg-muted/20 p-2.5">
            {(ticket.aiSentiment || ticket.isEscalated) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {ticket.aiSentiment && <SentimentBadge sentiment={ticket.aiSentiment} />}
                {ticket.isEscalated && (
                  <EscalatedBadge toRole={ticket.escalatedToRole} />
                )}
              </div>
            )}
            {ticket.aiReasoning && (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {ticket.aiReasoning}
              </p>
            )}
          </div>
        ) : (
          ticket.aiStatus !== "PENDING" && (
            <p className="text-[11px] text-muted-foreground">
              {ticket.aiStatus === "FAILED"
                ? "AI triage failed after retries. You can retry manually below."
                : "No AI triage data available for this ticket."}
            </p>
          )
        )}

        {showRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRetrying}
            onClick={handleRetry}
            className="h-8 w-full justify-center gap-1.5 text-xs"
          >
            {isRetrying ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            {isRetrying ? "Queueing..." : "Retry AI Triage"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
