"use client";

import { useRouter } from "next/navigation";
import { TableRow } from "@/components/ui/table";

interface ClickableTableRowProps {
  href: string;
  children: React.ReactNode;
}

// Poori horizontal row ko clickable banata hai aur crisp hover highlight deta hai
export function ClickableTableRow({ href, children }: ClickableTableRowProps) {
  const router = useRouter();

  return (
    <TableRow
      onClick={() => router.push(href)}
      className="h-10 cursor-pointer transition-colors hover:bg-accent/70 dark:hover:bg-muted/80"
    >
      {children}
    </TableRow>
  );
}
