"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Inbox, Plus } from "lucide-react";
import { useUIStore } from "@/store/useUIStore";
import type { PaginationMeta, Ticket } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PriorityBadge, StatusBadge } from "./TicketBadges";

interface TicketTableProps {
  tickets: Ticket[];
  pagination: PaginationMeta;
}

export function TicketTable({ tickets, pagination }: TicketTableProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const setCreateModalOpen = useUIStore((state) => state.setCreateModalOpen);

  function goToPage(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    router.push(`${pathname}?${params.toString()}`);
  }

  if (tickets.length === 0) {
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

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-24 text-xs font-semibold">Key</TableHead>
              <TableHead className="min-w-[240px] text-xs font-semibold">
                Summary
              </TableHead>
              <TableHead className="w-28 text-xs font-semibold">
                Status
              </TableHead>
              <TableHead className="w-24 text-xs font-semibold">
                Priority
              </TableHead>
              <TableHead className="w-40 text-xs font-semibold">
                Department
              </TableHead>
              <TableHead className="w-36 text-xs font-semibold">
                Assignee
              </TableHead>
              <TableHead className="w-28 text-right text-xs font-semibold">
                Created
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.map((t) => (
              <TableRow key={t.id} className="h-10 hover:bg-muted/30">
                <TableCell className="font-mono text-xs font-medium text-muted-foreground">
                  <Link
                    href={`/tickets/${t.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    TKT-{t.ticketNumber}
                  </Link>
                </TableCell>
                <TableCell className="max-w-md truncate text-xs font-medium text-foreground">
                  <Link
                    href={`/tickets/${t.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {t.title}
                  </Link>
                </TableCell>
                <TableCell>
                  <StatusBadge status={t.status} />
                </TableCell>
                <TableCell>
                  <PriorityBadge priority={t.priority} />
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {t.department?.name ?? "Unassigned"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {t.assignee?.name ?? "Unassigned"}
                </TableCell>
                <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                  {/* date-fns fixed format prevents SSR vs Browser locale hydration mismatch */}
                  {format(new Date(t.createdAt), "dd MMM yyyy")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Bar */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Page {pagination.page} of {Math.max(pagination.totalPages, 1)} (
          {pagination.total} total)
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={pagination.page <= 1}
            onClick={() => goToPage(pagination.page - 1)}
          >
            <ChevronLeft className="mr-1 h-3.5 w-3.5" />
            Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => goToPage(pagination.page + 1)}
          >
            Next
            <ChevronRight className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
