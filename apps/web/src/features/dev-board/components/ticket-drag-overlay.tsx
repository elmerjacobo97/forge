import { markdownToPlainText } from "@/lib/markdown-text";
import { cn } from "@/lib/utils";

import { PRIORITY_COLORS, type Ticket } from "../types/board";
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
        "relative cursor-grabbing overflow-hidden rounded-lg border border-input/50 bg-card py-2.5 pr-2.5 pl-6 shadow-lg ring-1 ring-primary/20",
        timerRunning && "border-primary/40 bg-primary/5",
      )}
    >
      <span
        aria-hidden
        className={cn("absolute inset-y-0 left-0 w-0.5", PRIORITY_COLORS[ticket.priority])}
      />

      <div className="min-w-0 pr-6">
        <p className="wrap-anywhere text-[13px] leading-snug font-medium">{ticket.title}</p>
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
