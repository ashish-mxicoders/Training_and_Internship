import Link from "next/link";
import { format } from "date-fns";
import type { PaginationMeta, Ticket } from "@/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyTicketsState } from "./EmptyTicketsState";
import { PriorityBadge, StatusBadge } from "./TicketBadges";
import { TicketPagination } from "./TicketPagination";

interface TicketTableProps {
  tickets: Ticket[];
  pagination: PaginationMeta;
}

// Pure Server Component: table rows aur badges ka koi JS browser me bundle nahi hoga
export function TicketTable({ tickets, pagination }: TicketTableProps) {
  if (tickets.length === 0) {
    return <EmptyTicketsState />;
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
                  {format(new Date(t.createdAt), "dd MMM yyyy")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <TicketPagination pagination={pagination} />
    </div>
  );
}
