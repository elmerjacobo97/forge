import { describe, expect, it } from "vitest";
import { getWeekBounds, parseWeekStart, shiftWeek } from "./week";
import { buildWeeklyMarkdown } from "./weekly-markdown";

describe("week helpers", () => {
  it("resolves Monday-Sunday bounds for any date in the week", () => {
    // 2026-12-17 is a Thursday -> Monday is 2026-12-14, Sunday is 2026-12-20
    const weekStart = parseWeekStart(undefined, new Date("2026-12-17T16:00:00.000Z"));
    expect(weekStart).toBe("2026-12-14");

    const bounds = getWeekBounds(weekStart);
    expect(bounds.weekStart).toBe("2026-12-14");
    expect(bounds.weekEnd).toBe("2026-12-20");
    expect(bounds.fromIso).toBe("2026-12-14T00:00:00.000Z");
    expect(bounds.toIso).toBe("2026-12-20T23:59:59.999Z");

    expect(shiftWeek(weekStart, -1)).toBe("2026-12-07");
    expect(shiftWeek(weekStart, 1)).toBe("2026-12-21");
  });

  it("snaps an explicit mid-week YYYY-MM-DD param to its Monday", () => {
    expect(parseWeekStart("2026-12-20")).toBe("2026-12-14");
    expect(parseWeekStart("2026-12-14")).toBe("2026-12-14");
  });
});

describe("buildWeeklyMarkdown", () => {
  it("groups tickets and work logs by project and kind with durations", () => {
    const markdown = buildWeeklyMarkdown({
      weekStart: "2026-12-14",
      weekEnd: "2026-12-20",
      projects: [{ id: "p1", name: "Forge" }],
      tickets: [
        {
          id: "t1",
          projectId: "p1",
          projectName: "Forge",
          title: "Implement Work Log",
          column: "done",
          weekElapsedMs: 5_400_000,
        },
        {
          id: "t2",
          projectId: "p1",
          projectName: "Forge",
          title: "Only commented this week",
          column: "review",
          weekElapsedMs: 0,
        },
      ],
      workLogs: [
        {
          id: "wl-1",
          projectId: "p1",
          summary: "Architecture review",
          kind: "review",
          durationMinutes: 45,
          participants: ["alice", "bob"],
          notes: null,
          occurredAt: "2026-12-16T15:00:00.000Z",
          createdAt: "2026-12-16T15:00:00.000Z",
          updatedAt: "2026-12-16T15:00:00.000Z",
        },
        {
          id: "wl-2",
          projectId: null,
          summary: "Company all-hands",
          kind: "meeting",
          durationMinutes: 60,
          participants: [],
          notes: null,
          occurredAt: "2026-12-15T18:00:00.000Z",
          createdAt: "2026-12-15T18:00:00.000Z",
          updatedAt: "2026-12-15T18:00:00.000Z",
        },
      ],
    });

    expect(markdown).toContain("# Weekly Summary (2026-12-14 – 2026-12-20)");
    expect(markdown).toContain("## Forge");
    expect(markdown).toContain("Dev: 1h 30m");
    expect(markdown).toContain("- [done] Implement Work Log (1h 30m)");
    expect(markdown.split("\n")).toContain("- [review] Only commented this week");
    expect(markdown).toContain("### Review");
    expect(markdown).toContain("- Architecture review (45m) — alice, bob");
    expect(markdown).toContain("## General");
    expect(markdown).toContain("### Meeting");
    expect(markdown).toContain("- Company all-hands (1h)");
  });

  it("produces a clean empty message when there are no tickets or work logs", () => {
    const markdown = buildWeeklyMarkdown({
      weekStart: "2026-12-14",
      weekEnd: "2026-12-20",
      projects: [],
      tickets: [],
      workLogs: [],
    });

    expect(markdown).toContain("No tickets or work logs recorded for this week.");
  });
});
