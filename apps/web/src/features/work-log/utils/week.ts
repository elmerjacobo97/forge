import { WORK_LOG_KINDS } from "../types";
import type { WorkLogKind } from "../types";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatUtcDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseUtcDate(value: string): Date | null {
  const match = value.match(DATE_PATTERN);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function mondayOf(date: Date): Date {
  const dayOfWeek = date.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + diffToMonday),
  );
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseWeekStart(raw?: string | string[], now = new Date()): string {
  const candidate = firstParam(raw);
  if (candidate) {
    const parsed = parseUtcDate(candidate);
    if (parsed) return formatUtcDate(mondayOf(parsed));
  }
  const localTodayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return formatUtcDate(mondayOf(localTodayUtc));
}

export function shiftWeek(weekStart: string, deltaWeeks: number): string {
  const base = parseUtcDate(weekStart) ?? mondayOf(new Date());
  const shifted = new Date(base.getTime() + deltaWeeks * 7 * 24 * 60 * 60 * 1000);
  return formatUtcDate(shifted);
}

export interface WeekBounds {
  weekStart: string;
  weekEnd: string;
  fromIso: string;
  toIso: string;
  label: string;
}

export function getWeekBounds(weekStart: string): WeekBounds {
  const monday = parseUtcDate(weekStart) ?? mondayOf(new Date());
  const sunday = new Date(monday.getTime() + 6 * 24 * 60 * 60 * 1000);
  const startStr = formatUtcDate(monday);
  const endStr = formatUtcDate(sunday);

  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const label = `${fmt.format(monday)} – ${fmt.format(sunday)}, ${sunday.getUTCFullYear()}`;

  return {
    weekStart: startStr,
    weekEnd: endStr,
    fromIso: `${startStr}T00:00:00.000Z`,
    toIso: `${endStr}T23:59:59.999Z`,
    label,
  };
}

export interface WorkLogSearchFilters {
  week: string;
  tab: "entries" | "summary";
  kind: WorkLogKind | "all";
  projectId: string;
  participant: string;
}

export function parseWorkLogSearchParams(
  params: Record<string, string | string[] | undefined>,
  now = new Date(),
): WorkLogSearchFilters {
  const week = parseWeekStart(params.week, now);
  const rawTab = firstParam(params.tab);
  const tab = rawTab === "summary" ? "summary" : "entries";

  const rawKind = firstParam(params.kind);
  const kind: WorkLogKind | "all" =
    rawKind && (WORK_LOG_KINDS as readonly string[]).includes(rawKind)
      ? (rawKind as WorkLogKind)
      : "all";

  const projectId = firstParam(params.projectId) ?? "all";
  const participant = firstParam(params.participant)?.trim().toLowerCase() || "all";

  return { week, tab, kind, projectId, participant };
}
