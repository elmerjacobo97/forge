import type { TicketFormValues } from "../schemas/ticket";
import { isTimerColumn, type ColumnId, type Ticket } from "../types/board";
import { nowISO, startTimer, stopTimer } from "./timer";

export interface MoveSlot {
  aboveTicketId: string | null;
  belowTicketId: string | null;
}

export interface TicketMovePlan {
  ticket: Ticket;
  slot: MoveSlot | null;
  needsRebalance: boolean;
}

export function compareTickets(a: Ticket, b: Ticket): number {
  if (a.position !== b.position) return b.position - a.position;
  const byCreated = b.createdAt.localeCompare(a.createdAt);
  if (byCreated !== 0) return byCreated;
  return b.id.localeCompare(a.id);
}

export function positionAtStart(tickets: Ticket[]): number {
  const first = tickets[0];
  return first ? first.position + 1024 : 0;
}

export function slotForIndex(orderedTickets: Ticket[], insertIndex: number): MoveSlot {
  const clamped = Math.max(0, Math.min(insertIndex, orderedTickets.length));
  return {
    aboveTicketId: clamped > 0 ? (orderedTickets[clamped - 1]?.id ?? null) : null,
    belowTicketId: clamped < orderedTickets.length ? (orderedTickets[clamped]?.id ?? null) : null,
  };
}

function computePosition(
  targetTickets: Ticket[],
  slot: MoveSlot | null,
): { position: number; needsRebalance: boolean } {
  if (!slot || slot.aboveTicketId === null) {
    return { position: positionAtStart(targetTickets), needsRebalance: false };
  }

  const aboveIndex = targetTickets.findIndex((item) => item.id === slot.aboveTicketId);
  if (aboveIndex === -1) {
    return { position: positionAtStart(targetTickets), needsRebalance: false };
  }

  const above = targetTickets[aboveIndex];
  const below =
    slot.belowTicketId !== null
      ? targetTickets.find((item) => item.id === slot.belowTicketId)
      : targetTickets[aboveIndex + 1];

  if (!below) {
    return { position: above.position - 1024, needsRebalance: false };
  }

  const gap = above.position - below.position;
  if (gap > 1) {
    return { position: below.position + Math.floor(gap / 2), needsRebalance: false };
  }

  return {
    position: gap === 1 ? below.position + 0.5 : above.position,
    needsRebalance: true,
  };
}

export function createTicket(values: TicketFormValues, projectId: string): Ticket {
  const now = nowISO();
  return {
    id: crypto.randomUUID(),
    projectId,
    title: values.title,
    description: values.description,
    column: "backlog",
    position: Date.now(),
    priority: values.priority,
    createdAt: now,
    timerStartedAt: null,
    totalElapsedMs: 0,
    isPaused: false,
    lastMovedAt: now,
    branch: null,
    prUrl: null,
    responsibleName: values.responsibleName,
    startDate: values.startDate,
    dueDate: values.dueDate,
    complexity: values.complexity,
  };
}

export function planTicketMove(
  ticket: Ticket,
  target: ColumnId,
  allTickets: Ticket[],
  slot: MoveSlot | null = null,
): TicketMovePlan {
  const targetTickets = allTickets
    .filter((item) => item.column === target && item.id !== ticket.id)
    .sort(compareTickets);
  const { position, needsRebalance } = computePosition(targetTickets, slot);

  let updated = ticket;
  if (isTimerColumn(target)) updated = startTimer(updated);
  if (isTimerColumn(ticket.column) && !isTimerColumn(target)) updated = stopTimer(updated);

  return {
    ticket: {
      ...updated,
      column: target,
      position,
      lastMovedAt: ticket.column === target ? ticket.lastMovedAt : nowISO(),
    },
    slot,
    needsRebalance,
  };
}

export function moveTicket(
  ticket: Ticket,
  target: ColumnId,
  allTickets: Ticket[],
  slot: MoveSlot | null = null,
): Ticket {
  return planTicketMove(ticket, target, allTickets, slot).ticket;
}
