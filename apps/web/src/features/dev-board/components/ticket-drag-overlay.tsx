import { markdownToPlainText } from "@/lib/markdown-text";
import { cn } from "@/lib/utils";

import type { Ticket } from "../types/board";
import { useTicketCardState } from "../hooks/use-ticket-card-state";
import {
  TicketCardFooter,
  TicketComplexityBadge,
  TicketDates,
  TicketPriorityBadge,
} from "./ticket-card-parts";

interface TicketDragOverlayProps {
  ticket: Ticket;
}

export function TicketDragOverlay({ ticket }: TicketDragOverlayProps) {
  const {
    timerRunning,
    elapsed,
    startLabel,
    dueLabel,
    overdue,
    hasTimer,
    commentCount,
    hasFooter,
  } = useTicketCardState(ticket);

  return (
    <div
      className={cn(
        "relative cursor-grabbing overflow-hidden rounded-lg border border-input/50 bg-card px-3 py-2.5 shadow-lg ring-1 ring-primary/20",
        timerRunning && "border-primary/40 bg-primary/5",
      )}
    >
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 flex-1 text-[13px] leading-snug font-medium wrap-anywhere">
            {ticket.title}
          </p>
          <span
            aria-hidden
            className="-my-1 -mr-1.5 size-8 shrink-0"
          />
        </div>
        {ticket.description && (
          <p className="mt-1 line-clamp-2 text-xs wrap-anywhere text-muted-foreground">
            {markdownToPlainText(ticket.description)}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <TicketPriorityBadge priority={ticket.priority} />
          {ticket.complexity && <TicketComplexityBadge complexity={ticket.complexity} />}
        </div>
        <TicketDates
          ticket={ticket}
          startLabel={startLabel}
          dueLabel={dueLabel}
          overdue={overdue}
        />
      </div>

      {hasFooter && (
        <TicketCardFooter
          ticket={ticket}
          hasTimer={hasTimer}
          timerRunning={timerRunning}
          elapsed={elapsed}
          commentCount={commentCount}
        />
      )}
    </div>
  );
}
