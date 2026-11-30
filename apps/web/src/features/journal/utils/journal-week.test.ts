import { describe, expect, it } from "vitest";

import { dayHeading, mondayOf, resolveWeekStart, weekHref, weekRangeLabel } from "./journal-week";
import { ticketActivitySummary } from "./ticket-activity";

describe("mondayOf", () => {
  it.each([
    ["2026-11-09", "2026-11-09"],
    ["2026-11-12", "2026-11-09"],
    ["2026-11-15", "2026-11-09"],
    ["2026-11-16", "2026-11-16"],
  ])("maps %s to its Monday %s", (date, monday) => {
    expect(mondayOf(date)).toBe(monday);
  });
});

describe("resolveWeekStart", () => {
  it("snaps any valid date to its Monday", () => {
    expect(resolveWeekStart("2026-11-12", "2026-01-01")).toBe("2026-11-09");
  });

  it("falls back to the current week when the value is missing or invalid", () => {
    expect(resolveWeekStart(undefined, "2026-11-12")).toBe("2026-11-09");
    expect(resolveWeekStart("not-a-date", "2026-11-12")).toBe("2026-11-09");
    expect(resolveWeekStart("2026-02-31", "2026-11-12")).toBe("2026-11-09");
  });
});

describe("weekRangeLabel", () => {
  it("collapses the month inside one month", () => {
    expect(weekRangeLabel("2026-11-09")).toBe("Nov 9 – 15, 2026");
  });

  it("shows both months when the week crosses a month", () => {
    expect(weekRangeLabel("2026-10-26")).toBe("Oct 26 – Nov 1, 2026");
  });
});

describe("dayHeading", () => {
  it("formats the weekday and date", () => {
    expect(dayHeading("2026-11-10")).toBe("Tuesday, Nov 10");
  });
});

describe("weekHref", () => {
  it("keeps the project filter only when set", () => {
    expect(weekHref("2026-11-09", undefined)).toBe("/journal?week=2026-11-09");
    expect(weekHref("2026-11-09", "p-1")).toBe("/journal?week=2026-11-09&project=p-1");
  });
});

describe("ticketActivitySummary", () => {
  it("pluralizes moves and comments", () => {
    expect(ticketActivitySummary(1, 0)).toBe("1 move");
    expect(ticketActivitySummary(2, 3)).toBe("2 moves · 3 comments");
    expect(ticketActivitySummary(0, 0)).toBe("");
  });
});
