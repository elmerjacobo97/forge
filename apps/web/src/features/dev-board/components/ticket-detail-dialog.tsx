"use client";

import { useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PencilEdit01Icon } from "@hugeicons/core-free-icons";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { COLUMN_LABELS, PRIORITY_LABELS, type ColumnId, type Ticket } from "../types/board";
import { TicketDetailBody } from "./ticket-detail-sections";

const NEUTRAL_BADGE = "rounded-md border border-border bg-muted px-1.5 text-muted-foreground";

const COLUMN_BADGE_CLASSES: Record<ColumnId, string> = {
  backlog: NEUTRAL_BADGE,
  todo: NEUTRAL_BADGE,
  in_progress: "rounded-md border border-primary/30 bg-primary/10 px-1.5 text-primary",
  validation:
    "rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 text-amber-700 dark:text-amber-300",
  review: "rounded-md border border-primary/30 bg-primary/10 px-1.5 text-primary",
  done: NEUTRAL_BADGE,
};

export function TicketDetailDialog({
  ticket,
  projectName,
  open,
  onOpenChange,
  onEdit,
}: {
  ticket: Ticket | null;
  projectName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: () => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent
        // Focusing the comment box would scroll down and open the keyboard on phones.
        initialFocus={bodyRef}
        className="max-h-[90dvh] grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-4 overflow-hidden sm:max-w-lg"
      >
        <DialogHeader className="pr-8">
          <DialogTitle>{ticket?.title ?? "Ticket"}</DialogTitle>
          <DialogDescription>{projectName}</DialogDescription>
          {ticket ? (
            <div className="flex flex-wrap gap-2 pt-1">
              <Badge className={COLUMN_BADGE_CLASSES[ticket.column]}>
                {COLUMN_LABELS[ticket.column]}
              </Badge>
              <Badge
                variant="outline"
                className="border px-1.5 normal-case tracking-normal"
              >
                {PRIORITY_LABELS[ticket.priority]}
              </Badge>
            </div>
          ) : null}
        </DialogHeader>

        <div
          ref={bodyRef}
          tabIndex={-1}
          className="outline-none -mx-6 min-h-0 overflow-y-auto px-6"
        >
          {ticket ? <TicketDetailBody ticket={ticket} /> : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={onEdit}
            disabled={!ticket}
            className="gap-1.5"
          >
            <HugeiconsIcon
              icon={PencilEdit01Icon}
              strokeWidth={2}
              className="size-3.5"
            />
            Edit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
