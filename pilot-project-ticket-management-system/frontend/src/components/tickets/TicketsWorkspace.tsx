"use client";

import { LayoutGrid, List } from "lucide-react";
import { useUIStore } from "@/store/useUIStore";
import type { Department, Role, Ticket } from "@/types";
import { Button } from "@/components/ui/button";
import { AutoRefreshPending } from "./AutoRefreshPending";
import { TicketBoard } from "./TicketBoard";
import { TicketFilters } from "./TicketFilters";

interface TicketsWorkspaceProps {
  tickets: Ticket[];
  departments: Department[];
  userRole: Role;
  earliestDate?: string | null;
  // Server-rendered TicketTable slot (0 client JS for table rows!)
  tableSlot: React.ReactNode;
}

export function TicketsWorkspace({
  tickets,
  departments,
  userRole,
  earliestDate,
  tableSlot,
}: TicketsWorkspaceProps) {
  const { ticketView, setTicketView } = useUIStore();
  const hasPendingAI = tickets.some((t) => t.aiStatus === "PENDING");

  return (
    <div className="space-y-4">
      <AutoRefreshPending hasPending={hasPendingAI} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TicketFilters
          departments={departments}
          earliestDate={earliestDate}
          userRole={userRole}
        />

        {/* List / Board Toggle */}
        <div className="flex items-center rounded border border-border bg-muted/40 p-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setTicketView("list")}
            className={`h-7 gap-1.5 px-2.5 text-xs ${
              ticketView === "list"
                ? "bg-background shadow-2xs text-amber-600 dark:text-[var(--gold)] font-semibold"
                : "text-muted-foreground"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            List
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setTicketView("board")}
            className={`h-7 gap-1.5 px-2.5 text-xs ${
              ticketView === "board"
                ? "bg-background shadow-2xs text-amber-600 dark:text-[var(--gold)] font-semibold"
                : "text-muted-foreground"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Board
          </Button>
        </div>
      </div>

      {ticketView === "list" ? (
        tableSlot
      ) : (
        <TicketBoard tickets={tickets} userRole={userRole} />
      )}
    </div>
  );
}
