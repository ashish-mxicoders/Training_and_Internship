import Link from "next/link";
import { ArrowLeft, TicketX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function TicketNotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
      <TicketX className="h-10 w-10 text-muted-foreground/60" />
      <h2 className="text-base font-semibold">Ticket not found</h2>
      <p className="text-xs text-muted-foreground">
        The ticket you&apos;re looking for doesn&apos;t exist or you don&apos;t
        have access.
      </p>
      <Button asChild size="sm" variant="secondary">
        <Link href="/tickets">
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
          Back to Tickets
        </Link>
      </Button>
    </div>
  );
}
