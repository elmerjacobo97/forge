import { describe, expect, it } from "vitest";

import type { WorkLog } from "../types";
import { getWeekBounds } from "./week";
import {
  applyRealtimeWorkLog,
  collectParticipants,
  filterWorkLogs,
  isWorkLogInBounds,
} from "./work-log-state";

const bounds = getWeekBounds("2026-12-14");

function makeLog(overrides: Partial<WorkLog> = {}): WorkLog {
  return {
    id: "wl-1",
    projectId: "proj-1",
    summary: "Daily standup",
    kind: "meeting",
    durationMinutes: 30,
    participants: ["alice"],
    notes: null,
    occurredAt: "2026-12-16T15:00:00.000Z",
    createdAt: "2026-12-16T15:00:00.000Z",
    updatedAt: "2026-12-16T15:00:00.000Z",
    ...overrides,
  };
}

describe("work-log-state", () => {
  it("compares Postgres timezone offsets accurately against week bounds", () => {
    expect(
      isWorkLogInBounds(
        { occurredAt: "2026-12-20T23:59:59+00:00" },
        bounds,
      ),
    ).toBe(true);
    expect(
      isWorkLogInBounds(
        { occurredAt: "2026-12-20T20:00:00-05:00" }, // 2026-12-21T01:00:00Z -> next week
        bounds,
      ),
    ).toBe(false);
    expect(
      isWorkLogInBounds(
        { occurredAt: "2026-12-13T20:00:00-05:00" }, // 2026-12-14T01:00:00Z -> inside week
        bounds,
      ),
    ).toBe(true);
  });

  it("inserts entries within the active week in descending occurredAt order and deduplicates by id", () => {
    const existing = makeLog({ id: "wl-1", occurredAt: "2026-12-15T10:00:00.000Z" });
    const newer = makeLog({
      id: "wl-2",
      summary: "Logged from CLI",
      occurredAt: "2026-12-18T14:00:00+00:00",
    });

    const inserted = applyRealtimeWorkLog([existing], { action: "insert", workLog: newer }, bounds);
    expect(inserted.map((item) => item.id)).toEqual(["wl-2", "wl-1"]);

    const deduped = applyRealtimeWorkLog(
      inserted,
      { action: "insert", workLog: { ...newer, summary: "Deduped" } },
      bounds,
    );
    expect(deduped).toHaveLength(2);
    expect(deduped[0]?.summary).toBe("Deduped");
  });

  it("ignores inserts outside the active week and removes entries updated out of bounds", () => {
    const existing = makeLog({ id: "wl-1", occurredAt: "2026-12-16T10:00:00.000Z" });
    const previousWeek = makeLog({ id: "wl-old", occurredAt: "2026-12-10T10:00:00.000Z" });

    const unchanged = applyRealtimeWorkLog(
      [existing],
      { action: "insert", workLog: previousWeek },
      bounds,
    );
    expect(unchanged).toEqual([existing]);

    const movedOut = applyRealtimeWorkLog(
      [existing],
      {
        action: "update",
        workLog: { ...existing, occurredAt: "2026-12-22T10:00:00.000Z" },
      },
      bounds,
    );
    expect(movedOut).toEqual([]);
  });

  it("deletes matching entries and leaves unrelated state untouched", () => {
    const a = makeLog({ id: "wl-a" });
    const b = makeLog({ id: "wl-b" });

    const afterDelete = applyRealtimeWorkLog([a, b], { action: "delete", workLog: a }, bounds);
    expect(afterDelete).toEqual([b]);

    const noOp = applyRealtimeWorkLog([b], { action: "delete", workLog: a }, bounds);
    expect(noOp).toBe(noOp);
    expect(noOp).toEqual([b]);
  });

  it("collects unique sorted participants and filters by kind, project, and participant", () => {
    const logs = [
      makeLog({ id: "1", kind: "meeting", projectId: "p1", participants: ["zoe", "ana"] }),
      makeLog({ id: "2", kind: "review", projectId: null, participants: ["ana", "bob"] }),
    ];

    expect(collectParticipants(logs)).toEqual(["ana", "bob", "zoe"]);
    expect(filterWorkLogs(logs, { kind: "review" }).map((l) => l.id)).toEqual(["2"]);
    expect(filterWorkLogs(logs, { projectId: "none" }).map((l) => l.id)).toEqual(["2"]);
    expect(filterWorkLogs(logs, { projectId: "p1" }).map((l) => l.id)).toEqual(["1"]);
    expect(filterWorkLogs(logs, { participant: "BOB" }).map((l) => l.id)).toEqual(["2"]);
  });
});
