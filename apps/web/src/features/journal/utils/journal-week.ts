import { addDays, isValidIsoDate, mondayOf } from "@forge/core";
import { format, parseISO } from "date-fns";

export { mondayOf };

/** Any valid date lands on its Monday; a missing or invalid value falls back to `today`. */
export function resolveWeekStart(param: string | undefined, today: string): string {
  return mondayOf(param && isValidIsoDate(param) ? param : today);
}

export function weekRangeLabel(weekStart: string): string {
  const start = parseISO(weekStart);
  const end = parseISO(addDays(weekStart, 6));
  if (start.getMonth() === end.getMonth()) {
    return `${format(start, "MMM d")} – ${format(end, "d, yyyy")}`;
  }
  return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
}

export function dayHeading(date: string): string {
  return format(parseISO(date), "EEEE, MMM d");
}

export function weekHref(weekStart: string, projectId: string | undefined): string {
  const params = new URLSearchParams({ week: weekStart });
  if (projectId) params.set("project", projectId);
  return `/journal?${params.toString()}`;
}
