import { describe, expect, it } from "vitest";

import { formatSchedule, getMonthGridDays, isMonth, shiftMonth, todayForPosts } from "./dates";

describe("post dates", () => {
  it("uses the day in Lima, not in UTC", () => {
    expect(todayForPosts(new Date("2026-12-24T03:00:00Z"))).toBe("2026-12-23");
    expect(todayForPosts(new Date("2026-12-24T05:00:00Z"))).toBe("2026-12-24");
  });

  it("fills the grid with full weeks that start on Monday", () => {
    const days = getMonthGridDays("2026-12");
    expect(days[0]).toBe("2026-11-30");
    expect(days[days.length - 1]).toBe("2027-01-03");
    expect(days).toHaveLength(35);
  });

  it("moves across years and rejects bad months", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(isMonth("2026-13")).toBe(false);
  });

  it("formats the date with the time only when there is one", () => {
    expect(formatSchedule({ scheduledOn: "2026-12-28", scheduledTime: "12:30" })).toBe(
      "Mon, Dec 28 · 12:30",
    );
    expect(formatSchedule({ scheduledOn: "2026-12-28", scheduledTime: null })).toBe("Mon, Dec 28");
    expect(formatSchedule({ scheduledOn: null, scheduledTime: null })).toBeNull();
  });
});
