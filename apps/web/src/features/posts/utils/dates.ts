import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfWeek,
} from "date-fns";

import { POSTS_TIME_ZONE } from "../config";

const DATE_FORMAT = "yyyy-MM-dd";
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const WEEK = { weekStartsOn: 1 } as const;

const publishingDay = new Intl.DateTimeFormat("en-CA", { timeZone: POSTS_TIME_ZONE });

function firstOfMonth(month: string): Date {
  return parseISO(`${month}-01`);
}

/** Today as YYYY-MM-DD where the posts are published, not where the server runs. */
export function todayForPosts(now = new Date()): string {
  return publishingDay.format(now);
}

export function toMonth(date: string): string {
  return date.slice(0, 7);
}

export function isMonth(value: string): boolean {
  return MONTH_PATTERN.test(value);
}

export function shiftMonth(month: string, delta: number): string {
  return format(addMonths(firstOfMonth(month), delta), "yyyy-MM");
}

/** Every day the month grid shows, in full weeks from Monday to Sunday. */
export function getMonthGridDays(month: string): string[] {
  const start = firstOfMonth(month);
  return eachDayOfInterval({
    start: startOfWeek(start, WEEK),
    end: endOfWeek(endOfMonth(start), WEEK),
  }).map((day) => format(day, DATE_FORMAT));
}

export function formatMonth(month: string): string {
  return format(firstOfMonth(month), "MMMM yyyy");
}

export function formatDay(date: string): string {
  return format(parseISO(date), "EEE, MMM d");
}

/** "Mon, Dec 28 · 12:30", or null when the post has no date. */
export function formatSchedule(post: {
  scheduledOn: string | null;
  scheduledTime: string | null;
}): string | null {
  if (!post.scheduledOn) return null;
  return [formatDay(post.scheduledOn), post.scheduledTime].filter(Boolean).join(" · ");
}
