import { useClock } from "@/lib/hooks/use-clock";
import { useIsClient } from "@/lib/hooks/use-is-client";

import { type Ticket, isTimerColumn } from "../types/board";
import { formatLocalDateTime, isOverdue } from "../utils/planning-dates";
import { computeElapsed } from "../utils/timer";

export function useTicketCardState(ticket: Ticket) {
  const hasMounted = useIsClient();

  const timerActive = isTimerColumn(ticket.column);
  const timerRunning = timerActive && ticket.timerStartedAt !== null && !ticket.isPaused;

  const now = useClock(timerRunning);
  const elapsed = now === null ? ticket.totalElapsedMs : computeElapsed(ticket, now);

  const startLabel = hasMounted ? formatLocalDateTime(ticket.startDate) : null;
  const dueLabel = hasMounted ? formatLocalDateTime(ticket.dueDate) : null;
  const overdue = hasMounted && isOverdue(ticket.dueDate, ticket.column === "done");
  const hasTimer = timerActive || ticket.totalElapsedMs > 0;
  const commentCount = ticket.commentCount ?? 0;
  const hasFooter = Boolean(ticket.responsibleName) || hasTimer || commentCount > 0;

  return {
    timerRunning,
    elapsed,
    startLabel,
    dueLabel,
    overdue,
    hasTimer,
    commentCount,
    hasFooter,
  };
}
