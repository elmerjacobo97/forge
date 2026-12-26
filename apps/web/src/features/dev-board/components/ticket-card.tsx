/* eslint-disable react-hooks/refs -- @dnd-kit/sortable exposes refs/listeners that must be applied during render */
import { useEffect, useRef } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { markdownToPlainText } from "@/lib/markdown-text";
import { cn } from "@/lib/utils";

import type { Ticket } from "../types/board";
import { useTicketCardState } from "../hooks/use-ticket-card-state";
import { useTicketActions } from "./ticket-actions-provider";
import { TicketCardMenu } from "./ticket-card-menu";
import {
  TicketCardFooter,
  TicketComplexityBadge,
  TicketDates,
  TicketPriorityBadge,
} from "./ticket-card-parts";

interface TicketCardProps {
  ticket: Ticket;
}

export function TicketCard({ ticket }: TicketCardProps) {
  const { onOpen } = useTicketActions();
  const sortable = useSortable({
    id: ticket.id,
  });
  const wasDraggingRef = useRef(false);

  useEffect(() => {
    if (sortable.isDragging) {
      wasDraggingRef.current = true;
      return;
    }
    if (!wasDraggingRef.current) return;

    const frame = requestAnimationFrame(() => {
      wasDraggingRef.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [sortable.isDragging]);

  const style = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
  };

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
      ref={sortable.setNodeRef}
      style={style}
      onPointerDown={(event) => {
        sortable.listeners?.onPointerDown?.(event);
      }}
      className={cn(
        "group relative cursor-grab touch-none overflow-hidden rounded-lg border border-input/50 bg-card px-3 py-2.5 shadow-xs transition-[border-color,box-shadow] duration-200 ease-out hover:border-foreground/15 hover:shadow-sm active:cursor-grabbing",
        sortable.isDragging && "opacity-30",
        timerRunning && "border-primary/40 bg-primary/5",
      )}
    >
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          {/* The ::after layer makes the whole card clickable without nesting buttons. */}
          <button
            type="button"
            className="min-w-0 flex-1 cursor-grab text-left text-[13px] leading-snug font-medium wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset active:cursor-grabbing"
            onClick={() => {
              if (wasDraggingRef.current) return;
              onOpen(ticket);
            }}
          >
            {ticket.title}
          </button>
          <TicketCardMenu ticket={ticket} />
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
