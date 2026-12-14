import type { TicketTimeAdjustInput } from "../schemas/ticket";
import type { TimeEntry } from "../types/analytics";
import type { Ticket } from "../types/board";
import { endTimeFromDuration, formatDuration, runningSegmentMs } from "./timer";

export type TicketTimeMode =
  { mode: "running"; startedAt: string } | { mode: "last"; entry: TimeEntry } | { mode: "total" };

export const TIME_PRESETS = [
  { label: "30m", ms: 1_800_000 },
  { label: "1h", ms: 3_600_000 },
  { label: "2h", ms: 7_200_000 },
  { label: "4h", ms: 14_400_000 },
];

export const MANUAL_TIME_PRESETS = [
  { label: "15m", ms: 900_000 },
  { label: "30m", ms: 1_800_000 },
  { label: "1h", ms: 3_600_000 },
  { label: "2h", ms: 7_200_000 },
];

export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function resolveManualEndedAt(
  dateKey: string | undefined,
  now = new Date(),
): string | undefined {
  if (!dateKey) return undefined;
  const todayKey = formatLocalDateKey(now);
  if (dateKey === todayKey) return undefined;
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1, 23, 59, 59).toISOString();
}

export function manualTotalPreview(currentTotalMs: number, addedMs: number): string {
  const safeAdded = Math.max(0, addedMs);
  return `New total: ${formatDuration(currentTotalMs + safeAdded)}`;
}

export function formatEntryDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

export function formatEntryRange(entry: TimeEntry): string {
  return `${formatEntryDate(entry.endedAt)} · ${formatClock(entry.startedAt)} – ${formatClock(entry.endedAt)}`;
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function buildTimePayload(
  ticketId: string,
  target: TicketTimeMode,
  initialMs: number,
  requestedMs: number,
  remove: boolean,
): TicketTimeAdjustInput {
  if (target.mode === "running") {
    if (requestedMs > initialMs + 60_000) {
      return { ticketId, action: "stop_with_duration", durationMs: requestedMs };
    }
    return {
      ticketId,
      action: "stop_at",
      endedAt: endTimeFromDuration(target.startedAt, requestedMs),
    };
  }
  if (target.mode === "last") {
    return remove
      ? { ticketId, action: "delete_last" }
      : { ticketId, action: "set_last_duration", durationMs: requestedMs };
  }
  return { ticketId, action: "set_total", durationMs: requestedMs };
}

export function timeSessionLabel(ticket: Ticket, target: TicketTimeMode): string {
  if (target.mode === "running") {
    return `Current session started ${formatClock(target.startedAt)} · ${formatDuration(runningSegmentMs(ticket) ?? 0)} so far`;
  }
  if (target.mode === "last") {
    return `Last session: ${formatClock(target.entry.startedAt)} – ${formatClock(target.entry.endedAt)} · ${formatDuration(target.entry.durationMs)}`;
  }
  return `No sessions recorded · logged total ${formatDuration(ticket.totalElapsedMs)}`;
}

export function timePreviewLabel(
  target: TicketTimeMode,
  durationMs: number,
  extendsSession: boolean,
): string {
  if (extendsSession) {
    return `Ends now · start moves back to fit ${formatDuration(durationMs)}`;
  }
  if (target.mode === "running") {
    return `Ends at ${formatClock(endTimeFromDuration(target.startedAt, durationMs))}`;
  }
  return `New duration: ${formatDuration(durationMs)}`;
}

export function timePrimaryLabel(target: TicketTimeMode): string {
  if (target.mode === "running") return "Stop timer";
  return target.mode === "last" ? "Save" : "Set total";
}
