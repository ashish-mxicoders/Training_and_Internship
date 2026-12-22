"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createTicketAction } from "@/actions/ticket.action";
import type { Department, Priority, Role } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface CreateTicketModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departments: Department[];
  userRole: Role;
}

export function CreateTicketModal({
  open,
  onOpenChange,
  departments,
  userRole,
}: CreateTicketModalProps) {
  const isStaff = userRole !== "USER";
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("MEDIUM");
  const [departmentId, setDepartmentId] = useState<string>("NONE");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const TITLE_MAX = 150;
  const isTitleTooLong = title.length > TITLE_MAX;

  function resetForm() {
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
    setDepartmentId("NONE");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (isTitleTooLong) return;
    setIsSubmitting(true);

    // Agar "NONE" selected hai toh departmentId undefined rakho (optional field)
    const result = await createTicketAction({
      title,
      description,
      ...(isStaff && { priority }),
      ...(departmentId !== "NONE" && { departmentId }),
    });

    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(`Ticket TKT-${result.ticket.ticketNumber} created!`);
    resetForm();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[6vh] translate-y-0 w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl xl:max-w-4xl max-h-[88vh] overflow-y-auto p-5 gap-4">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base font-semibold">
            Create Ticket
          </DialogTitle>
          <DialogDescription className="text-xs">
            Describe your issue clearly so our support team can triage it
            quickly.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_220px]">
            {/* Left Column: Title + Description */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="ticket-title" className="text-xs font-medium">
                    Summary / Title <span className="text-destructive">*</span>
                  </Label>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isTitleTooLong
                        ? "font-medium text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    {title.length}/{TITLE_MAX}
                  </span>
                </div>

                <Input
                  id="ticket-title"
                  placeholder="e.g. Unable to download monthly invoice"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                  aria-invalid={isTitleTooLong}
                  className="h-9 text-sm"
                  autoComplete="off"
                />

                {isTitleTooLong && (
                  <p role="alert" className="text-[11px] text-destructive">
                    Title cannot exceed {TITLE_MAX} characters ({title.length}/{TITLE_MAX}).
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ticket-desc" className="text-xs font-medium">
                  Description <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="ticket-desc"
                  placeholder="Steps to reproduce, expected behavior, or error details..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  minLength={5}
                  rows={7}
                  className="text-sm resize-none min-h-44 max-h-72 overflow-y-auto"
                />
              </div>
            </div>

            {/* Right Column: Department + Priority */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  Department (Optional)
                </Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger className="w-full data-[size=default]:h-9 text-sm">
                    <SelectValue placeholder="Auto / Unassigned" />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    side="bottom"
                    avoidCollisions={false}
                    className="max-h-56 overflow-y-auto"
                  >
                    <SelectItem value="NONE">Auto / Unassigned</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {isStaff && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Priority</Label>
                  <Select
                    value={priority}
                    onValueChange={(v) => setPriority(v as Priority)}
                  >
                    <SelectTrigger className="w-full data-[size=default]:h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent
                      position="popper"
                      side="bottom"
                      avoidCollisions={false}
                      className="max-h-56 overflow-y-auto"
                    >
                      <SelectItem value="LOW">Low</SelectItem>
                      <SelectItem value="MEDIUM">Medium</SelectItem>
                      <SelectItem value="HIGH">High</SelectItem>
                      <SelectItem value="URGENT">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting || isTitleTooLong}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Ticket"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
