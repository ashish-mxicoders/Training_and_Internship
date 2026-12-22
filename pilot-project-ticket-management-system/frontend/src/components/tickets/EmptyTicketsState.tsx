"use client";

import { Inbox, Plus } from "lucide-react";
import { useUIStore } from "@/store/useUIStore";
import { Button } from "@/components/ui/button";

export function EmptyTicketsState() {
  const setCreateModalOpen = useUIStore((state) => state.setCreateModalOpen);

  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded border border-dashed border-border py-12 text-center">
      <Inbox className="h-8 w-8 text-muted-foreground/60" />
      <p className="text-sm font-medium text-foreground">No tickets found</p>
      <p className="text-xs text-muted-foreground">
        Try clearing your filters or create a new ticket below.
      </p>
      <Button
        variant="gold"
        size="sm"
        onClick={() => setCreateModalOpen(true)}
        className="mt-2 h-8 gap-1.5 text-xs font-semibold"
      >
        <Plus className="h-3.5 w-3.5" />
        Create Ticket
      </Button>
    </div>
  );
}
