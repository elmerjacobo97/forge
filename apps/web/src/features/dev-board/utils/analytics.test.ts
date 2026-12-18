import { describe, expect, it } from "vitest";

import type { AnalyticsData, AnalyticsRange } from "../types/analytics";
import { analyticsCsv, buildAnalytics } from "./analytics";

const range: AnalyticsRange = {
  from: "2026-07-01T00:00:00.000Z",
  to: "2026-07-31T23:59:59.999Z",
};

const data: AnalyticsData = {
  tickets: [
    {
      id: "ticket-1",
      projectId: "project-1",
      title: "Ship analytics",
      description: "",
      column: "done",
      position: 0,
      priority: "high",
      createdAt: "2026-07-01T00:00:00.000Z",
      timerStartedAt: null,
      totalElapsedMs: 3_600_000,
      isPaused: false,
      lastMovedAt: "2026-07-03T12:00:00.000Z",
      branch: null,
      prUrl: null,
      responsibleName: null,
      startDate: null,
      dueDate: null,
      complexity: null,
    },
  ],
  events: [
    {
      id: "start",
      ticketId: "ticket-1",
      eventType: "started",
      fromColumn: "todo",
      toColumn: "in_progress",
      occurredAt: "2026-07-02T10:00:00.000Z",
    },
    {
      id: "done",
      ticketId: "ticket-1",
      eventType: "completed",
      fromColumn: "in_progress",
      toColumn: "done",
      occurredAt: "2026-07-03T12:00:00.000Z",
    },
  ],
  timeEntries: [
    {
      id: "entry-1",
      ticketId: "ticket-1",
      startedAt: "2026-07-02T10:00:00.000Z",
      endedAt: "2026-07-02T11:00:00.000Z",
      durationMs: 3_600_000,
    },
  ],
  workLogs: [],
};

describe("buildAnalytics", () => {
  it("aggregates completed work, cycle time, and logged time", () => {
    const summary = buildAnalytics(data, range);

    expect(summary.completed).toBe(1);
    expect(summary.loggedMs).toBe(3_600_000);
    expect(summary.averageCycleMs).toBe(26 * 60 * 60 * 1000);
    expect(summary.longestTicket?.title).toBe("Ship analytics");
    expect(summary.workLogMs).toBe(0);
  });

  it("breaks down Dev vs. Work Log time and by kind without altering cycle time or throughput", () => {
    const summary = buildAnalytics(
      {
        ...data,
        workLogs: [
          {
            id: "wl-1",
            kind: "meeting",
            durationMinutes: 45,
            occurredAt: "2026-07-02T14:00:00.000Z",
            summary: "Sprint planning",
          },
          {
            id: "wl-2",
            kind: "review",
            durationMinutes: 30,
            occurredAt: "2026-07-03T15:00:00.000Z",
            summary: "PR review",
          },
          {
            id: "wl-zero",
            kind: "other",
            durationMinutes: 0,
            occurredAt: "2026-07-03T16:00:00.000Z",
            summary: "No duration",
          },
        ],
      },
      range,
    );

    expect(summary.completed).toBe(1);
    expect(summary.loggedMs).toBe(3_600_000);
    expect(summary.averageCycleMs).toBe(26 * 60 * 60 * 1000);
    expect(summary.throughput).toEqual([{ date: "2026-07-03", completed: 1 }]);
    expect(summary.workLogMs).toBe(75 * 60_000);
    expect(summary.loggedTime).toEqual([
      { date: "2026-07-02", durationMs: 3_600_000, workLogMs: 45 * 60_000 },
      { date: "2026-07-03", durationMs: 0, workLogMs: 30 * 60_000 },
    ]);
    expect(summary.workLogByKind.find((item) => item.kind === "meeting")).toEqual({
      kind: "meeting",
      durationMs: 45 * 60_000,
      count: 1,
    });
    expect(summary.workLogByKind.find((item) => item.kind === "review")).toEqual({
      kind: "review",
      durationMs: 30 * 60_000,
      count: 1,
    });
    expect(summary.workLogByKind.find((item) => item.kind === "other")).toEqual({
      kind: "other",
      durationMs: 0,
      count: 0,
    });
  });

  it("exports top tickets as CSV", () => {
    const csv = analyticsCsv(buildAnalytics(data, range));

    expect(csv).toContain("Ship analytics");
    expect(csv).toContain("Time logged (minutes)");
  });
});
