import { Ticket } from "lucide-react";
import { serverFetch } from "@/lib/server-api";
import type { User } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function TicketsPage() {
  const { data } = await serverFetch<{ user?: User }>("/auth/me");
  const user = data.user;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Tickets</h1>
          <p className="text-xs text-muted-foreground">
            Manage, track, and triage support tickets across your workspace.
          </p>
        </div>
        {user && <Badge variant="secondary">{user.role} View</Badge>}
      </div>

      <Card className="border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              Workspace Ready — Slice 2 Coming Next
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Signed in as <span className="font-medium text-foreground">{user?.name}</span> ({user?.email}).
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Next up in Slice 2: Ticket creation modal, compact ticket table, status filters, and board view.
        </CardContent>
      </Card>
    </div>
  );
}
