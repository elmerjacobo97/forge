import { useRef, useState } from "react";
import type { DragEndEvent, DragOverEvent, DragStartEvent } from "@dnd-kit/core";

import { COLUMNS, type ColumnId, type Ticket } from "../types/board";
import { staleSessionMsForMove } from "../utils/stale-session";
import {
  compareTickets,
  planTicketMove,
  slotForIndex,
  type MoveSlot,
  type TicketMovePlan,
} from "../utils/tickets";

export function findTicket(tickets: Ticket[], id: string): Ticket | undefined {
  return tickets.find((ticket) => ticket.id === id);
}

export function isColumnId(value: string): value is ColumnId {
  return (COLUMNS as readonly string[]).includes(value);
}

function isBelowOverItem(event: DragOverEvent | DragEndEvent): boolean {
  const translated = event.active.rect?.current?.translated;
  const overRect = event.over?.rect;
  if (!translated || !overRect) return false;
  return translated.top + translated.height / 2 > overRect.top + overRect.height / 2;
}

interface UseBoardDragOptions {
  tickets: Ticket[];
  commitMove: (plan: TicketMovePlan, staleSessionMs: number | null) => void;
}

export function useBoardDrag({ tickets, commitMove }: UseBoardDragOptions) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [dragTickets, setDragTickets] = useState<Ticket[] | null>(null);
  const dragTicketsRef = useRef<Ticket[] | null>(null);
  const originTicketsRef = useRef<Ticket[] | null>(null);
  const originTicketRef = useRef<Ticket | null>(null);

  function resetDrag() {
    setActiveId(null);
    setOverId(null);
    dragTicketsRef.current = null;
    originTicketsRef.current = null;
    originTicketRef.current = null;
    setDragTickets(null);
  }

  function handleDragStart(event: DragStartEvent) {
    const id = String(event.active.id);
    setActiveId(id);
    originTicketsRef.current = tickets;
    originTicketRef.current = findTicket(tickets, id) ?? null;
    dragTicketsRef.current = tickets;
    setDragTickets(tickets);
  }

  function handleDragOver(event: DragOverEvent) {
    const overIdStr = event.over ? String(event.over.id) : null;
    setOverId(overIdStr);
    if (!overIdStr) return;

    const activeIdStr = String(event.active.id);
    const currentTickets = dragTicketsRef.current ?? tickets;
    const currentActiveTicket = findTicket(currentTickets, activeIdStr);
    if (!currentActiveTicket) return;

    const targetColumn = isColumnId(overIdStr)
      ? overIdStr
      : findTicket(currentTickets, overIdStr)?.column;
    if (!targetColumn || currentActiveTicket.column === targetColumn) return;

    const targetTickets = currentTickets
      .filter((item) => item.column === targetColumn && item.id !== activeIdStr)
      .sort(compareTickets);

    let slot: MoveSlot | null = null;
    if (!isColumnId(overIdStr)) {
      const overIndex = targetTickets.findIndex((item) => item.id === overIdStr);
      if (overIndex !== -1) {
        const insertIndex = overIndex + (isBelowOverItem(event) ? 1 : 0);
        slot = slotForIndex(targetTickets, insertIndex);
      }
    }

    const previewPlan = planTicketMove(currentActiveTicket, targetColumn, currentTickets, slot);
    const nextTickets = currentTickets.map((item) =>
      item.id === activeIdStr
        ? { ...currentActiveTicket, column: targetColumn, position: previewPlan.ticket.position }
        : item,
    );
    dragTicketsRef.current = nextTickets;
    setDragTickets(nextTickets);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    const currentTickets = dragTicketsRef.current ?? tickets;
    const originTickets = originTicketsRef.current ?? tickets;
    const activeIdStr = String(active.id);
    const originTicket = originTicketRef.current ?? findTicket(originTickets, activeIdStr);
    resetDrag();
    if (!over || !originTicket) return;

    const overIdStr = String(over.id);
    const previewTicket = findTicket(currentTickets, activeIdStr) ?? originTicket;
    const targetColumn = isColumnId(overIdStr)
      ? overIdStr
      : findTicket(currentTickets, overIdStr)?.column;

    if (!targetColumn) return;

    const orderedTargetWithActive = currentTickets
      .filter((item) => item.column === targetColumn)
      .sort(compareTickets);
    const orderedTargetWithoutActive = orderedTargetWithActive.filter(
      (item) => item.id !== activeIdStr,
    );

    let slot: MoveSlot | null = null;
    let hasExplicitSlot = false;

    if (isColumnId(overIdStr)) {
      if (previewTicket.column === targetColumn) {
        const currentIndex = orderedTargetWithActive.findIndex((item) => item.id === activeIdStr);
        slot = slotForIndex(orderedTargetWithoutActive, currentIndex);
        hasExplicitSlot = true;
      } else {
        slot = null;
      }
    } else if (activeIdStr === overIdStr) {
      const currentIndex = orderedTargetWithActive.findIndex((item) => item.id === activeIdStr);
      slot = slotForIndex(orderedTargetWithoutActive, currentIndex);
      hasExplicitSlot = true;
    } else if (previewTicket.column === targetColumn) {
      const overIndex = orderedTargetWithActive.findIndex((item) => item.id === overIdStr);
      if (overIndex === -1) return;
      slot = slotForIndex(orderedTargetWithoutActive, overIndex);
      hasExplicitSlot = true;
    } else {
      const overIndex = orderedTargetWithoutActive.findIndex((item) => item.id === overIdStr);
      if (overIndex !== -1) {
        const insertIndex = overIndex + (isBelowOverItem(event) ? 1 : 0);
        slot = slotForIndex(orderedTargetWithoutActive, insertIndex);
        hasExplicitSlot = true;
      }
    }

    if (originTicket.column === targetColumn) {
      if (!hasExplicitSlot || !slot) return;
      const originColumn = originTickets
        .filter((item) => item.column === targetColumn)
        .sort(compareTickets);
      const originIndex = originColumn.findIndex((item) => item.id === activeIdStr);
      const originWithoutActive = originColumn.filter((item) => item.id !== activeIdStr);
      const originSlot = slotForIndex(originWithoutActive, originIndex);
      if (
        slot.aboveTicketId === originSlot.aboveTicketId &&
        slot.belowTicketId === originSlot.belowTicketId
      ) {
        return;
      }
    }

    const plan = planTicketMove(originTicket, targetColumn, originTickets, slot);
    commitMove(plan, staleSessionMsForMove(originTicket, targetColumn));
  }

  const visibleTickets = dragTickets ?? tickets;
  const activeTicket = activeId ? findTicket(visibleTickets, activeId) : undefined;
  const overColumn: ColumnId | null = (() => {
    if (!overId) return null;
    if (isColumnId(overId)) return overId;
    return findTicket(visibleTickets, overId)?.column ?? null;
  })();

  return {
    visibleTickets,
    activeTicket,
    overColumn,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    handleDragCancel: resetDrag,
  };
}
