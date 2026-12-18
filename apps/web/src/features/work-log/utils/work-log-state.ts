import type { WorkLog, WorkLogKind } from "../types";
import type { WeekBounds } from "./week";
import type { WorkLogChange } from "./work-log-realtime";

export interface WorkLogFilterCriteria {
  kind?: WorkLogKind | "all";
  projectId?: string;
  participant?: string;
}

function compareWorkLogsDesc(a: WorkLog, b: WorkLog): number {
  const occurredDiff = Date.parse(b.occurredAt) - Date.parse(a.occurredAt);
  if (!Number.isNaN(occurredDiff) && occurredDiff !== 0) return occurredDiff;
  return b.createdAt.localeCompare(a.createdAt);
}

export function isWorkLogInBounds(
  log: Pick<WorkLog, "occurredAt">,
  bounds: Pick<WeekBounds, "fromIso" | "toIso">,
): boolean {
  const occurredMs = Date.parse(log.occurredAt);
  const fromMs = Date.parse(bounds.fromIso);
  const toMs = Date.parse(bounds.toIso);
  if (Number.isNaN(occurredMs) || Number.isNaN(fromMs) || Number.isNaN(toMs)) return false;
  return occurredMs >= fromMs && occurredMs <= toMs;
}

/**
 * Applies a realtime work log event on top of the entries loaded for the active week.
 * Entries outside the active week are ignored on insert and removed if an update moved them out.
 */
export function applyRealtimeWorkLog(
  entries: WorkLog[],
  change: WorkLogChange,
  bounds: Pick<WeekBounds, "fromIso" | "toIso">,
): WorkLog[] {
  const { action, workLog } = change;
  const withoutEntry = entries.filter((entry) => entry.id !== workLog.id);

  if (action === "delete") {
    return withoutEntry.length === entries.length ? entries : withoutEntry;
  }

  if (!isWorkLogInBounds(workLog, bounds)) {
    return withoutEntry.length === entries.length ? entries : withoutEntry;
  }

  return [...withoutEntry, workLog].sort(compareWorkLogsDesc);
}

export function collectParticipants(entries: WorkLog[]): string[] {
  return Array.from(new Set(entries.flatMap((log) => log.participants))).sort((a, b) =>
    a.localeCompare(b),
  );
}

export function filterWorkLogs(entries: WorkLog[], criteria: WorkLogFilterCriteria): WorkLog[] {
  const kind = criteria.kind && criteria.kind !== "all" ? criteria.kind : undefined;
  const projectId =
    criteria.projectId && criteria.projectId !== "all" ? criteria.projectId : undefined;
  const participant =
    criteria.participant && criteria.participant !== "all"
      ? criteria.participant.toLowerCase()
      : undefined;

  return entries.filter((log) => {
    if (kind && log.kind !== kind) return false;
    if (projectId === "none" && log.projectId !== null) return false;
    if (projectId && projectId !== "none" && log.projectId !== projectId) return false;
    if (participant && !log.participants.includes(participant)) return false;
    return true;
  });
}
