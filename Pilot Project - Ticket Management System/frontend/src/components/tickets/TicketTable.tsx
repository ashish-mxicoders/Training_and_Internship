import Link from "next/link";
import { format } from "date-fns";
import type { PaginationMeta, Role, Ticket } from "@/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClickableTableRow } from "./ClickableTableRow";
import { EmptyTicketsState } from "./EmptyTicketsState";
import {
  EscalatedBadge,
  PriorityBadge,
  SentimentBadge,
  StatusBadge,
} from "./TicketBadges";
import { TicketPagination } from "./TicketPagination";

interface TicketTableProps {
  tickets: Ticket[];
  pagination: PaginationMeta;
  userRole: Role;
}

// Pure Server Component: Customer (USER) ko Priority, Assignee, aur internal AI badges hide rehte hain
export function TicketTable({ tickets, pagination, userRole }: TicketTableProps) {
  if (tickets.length === 0) {
    return <EmptyTicketsState />;
  }

  const isStaff = userRole !== "USER";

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
              {isStaff && (
                <>
                  <TableHead className="w-24 text-xs font-semibold">
                    Priority
                  </TableHead>
                  <TableHead className="w-36 text-xs font-semibold">
                    AI Sentiment
                  </TableHead>
                </>
              )}
              <TableHead className="w-40 text-xs font-semibold">
                Department
              </TableHead>
              {isStaff && (
                <TableHead className="w-36 text-xs font-semibold">
                  Assignee
                </TableHead>
              )}
              <TableHead className="w-28 text-right text-xs font-semibold">
                Created
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.map((t) => (
              <ClickableTableRow key={t.id} href={`/tickets/${t.id}`}>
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
                {isStaff && (
                  <>
                    <TableCell>
                      <PriorityBadge priority={t.priority} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {t.aiSentiment ? (
                          <SentimentBadge sentiment={t.aiSentiment} />
                        ) : (
                          <span
                            className={`text-[11px] ${
                              t.aiStatus === "FAILED"
                                ? "text-destructive font-medium"
                                : "text-muted-foreground"
                            }`}
                          >
                            {t.aiStatus === "PENDING"
                              ? "Analyzing..."
                              : t.aiStatus === "FAILED"
                                ? "Failed"
                                : t.aiStatus === "SKIPPED"
                                  ? "Skipped"
                                  : "—"}
                          </span>
                        )}
                        {t.isEscalated && <EscalatedBadge toRole={t.escalatedToRole} />}
                      </div>
                    </TableCell>
                  </>
                )}
                <TableCell className="text-xs text-muted-foreground">
                  {t.department?.name ?? "Unassigned"}
                </TableCell>
                {isStaff && (
                  <TableCell className="text-xs text-muted-foreground">
                    {t.assignee?.name ?? "Unassigned"}
                  </TableCell>
                )}
                <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                  {format(new Date(t.createdAt), "dd MMM yyyy")}
                </TableCell>
              </ClickableTableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <TicketPagination pagination={pagination} />
    </div>
  );
}
