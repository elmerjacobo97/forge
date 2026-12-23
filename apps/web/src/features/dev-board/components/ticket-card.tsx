/* eslint-disable react-hooks/refs -- @dnd-kit/sortable exposes refs/listeners that must be applied during render */
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { HugeiconsIcon } from "@hugeicons/react";
import { GripVerticalIcon } from "@hugeicons/core-free-icons";

import { markdownToPlainText } from "@/lib/markdown-text";
import { cn } from "@/lib/utils";

import { type ColumnId, type Ticket, PRIORITY_COLORS } from "../types/board";
import { useTicketCardState } from "../hooks/use-ticket-card-state";
import { TicketCardMenu } from "./ticket-card-menu";
import {
  TicketCardFooter,
  TicketComplexityBadge,
  TicketDates,
  TicketPriorityBadge,
} from "./ticket-card-parts";

interface TicketCardProps {
  ticket: Ticket;
  onOpen: (ticket: Ticket) => void;
  onEdit: (ticket: Ticket) => void;
  onComments: (ticket: Ticket) => void;
  onAdjust: (ticket: Ticket) => void;
  onMoveToColumn: (id: string, column: ColumnId) => void;
  onUpdate: (ticket: Ticket) => void;
  onDelete: (ticket: Ticket) => void;
}

export function TicketCard({
  ticket,
  onOpen,
  onEdit,
  onComments,
  onAdjust,
  onMoveToColumn,
  onUpdate,
  onDelete,
}: TicketCardProps) {
  const sortable = useSortable({
    id: ticket.id,
  });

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
      className={cn(
        "group relative overflow-hidden rounded-lg border border-input/50 bg-card py-2.5 pr-2.5 pl-6 shadow-xs transition-[border-color,box-shadow] duration-200 ease-out hover:border-foreground/15 hover:shadow-sm",
        sortable.isDragging && "opacity-30",
        timerRunning && "border-primary/40 bg-primary/5",
      )}
    >
      <span
        aria-hidden
        className={cn("absolute inset-y-0 left-0 w-0.5", PRIORITY_COLORS[ticket.priority])}
      />

      <div>
        <button
          type="button"
          className="absolute top-2.5 left-1.5 z-10 touch-none cursor-grab p-0.5 text-muted-foreground/50 opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 active:cursor-grabbing"
          aria-label="Drag"
          {...sortable.attributes}
          {...sortable.listeners}
        >
          <HugeiconsIcon
            icon={GripVerticalIcon}
            strokeWidth={2}
            className="size-3.5"
          />
        </button>

        <div className="min-w-0 pr-6">
          {/* The ::after layer makes the whole card clickable without nesting buttons. */}
          <button
            type="button"
            className="cursor-pointer text-left text-[13px] leading-snug font-medium wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
            onClick={() => onOpen(ticket)}
          >
            {ticket.title}
          </button>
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

        <TicketCardMenu
          ticket={ticket}
          onEdit={onEdit}
          onComments={onComments}
          onAdjust={onAdjust}
          onMoveToColumn={onMoveToColumn}
          onUpdate={onUpdate}
          onDelete={onDelete}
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
