/** Fallback zone for callers that read FORGE_TIME_ZONE from their own environment. */
export const DEFAULT_TIME_ZONE = "America/Lima";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseUtc(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = parseUtc(value);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function isMonday(value: string): boolean {
  return isValidIsoDate(value) && parseUtc(value).getUTCDay() === 1;
}

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function addDays(date: string, days: number): string {
  return new Date(parseUtc(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** Calendar day (YYYY-MM-DD) of an instant as seen in `timeZone`. */
export function localDate(instant: string | Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(typeof instant === "string" ? new Date(instant) : instant);
}

/** Monday of the week that contains `date` (both YYYY-MM-DD). */
export function mondayOf(date: string): string {
  const daysSinceMonday = (parseUtc(date).getUTCDay() + 6) % 7;
  return addDays(date, -daysSinceMonday);
}
