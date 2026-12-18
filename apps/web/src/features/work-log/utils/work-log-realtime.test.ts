import { describe, expect, it } from "vitest";

import { parseWorkLogChange } from "./work-log-realtime";

const baseRow = {
  id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
  user_id: "user-1",
  project_id: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  summary: "Weekly sync with team",
  kind: "meeting",
  duration_minutes: 45,
  participants: ["alice", "bob"],
  notes: "Agreed on release date.",
  occurred_at: "2026-12-16T15:00:00+00:00",
  created_at: "2026-12-16T15:05:00.123456+00:00",
  updated_at: "2026-12-16T15:05:00.123456+00:00",
};

describe("work-log-realtime", () => {
  it("parses insert, update, and delete payloads with Postgres row fields", () => {
    for (const action of ["insert", "update", "delete"] as const) {
      const parsed = parseWorkLogChange({ action, work_log: baseRow });
      expect(parsed).toEqual({
        action,
        workLog: {
          id: baseRow.id,
          projectId: baseRow.project_id,
          summary: baseRow.summary,
          kind: "meeting",
          durationMinutes: 45,
          participants: ["alice", "bob"],
          notes: "Agreed on release date.",
          occurredAt: baseRow.occurred_at,
          createdAt: baseRow.created_at,
          updatedAt: baseRow.updated_at,
        },
      });
    }
  });

  it("handles nullable project_id, duration_minutes, and notes", () => {
    const parsed = parseWorkLogChange({
      action: "insert",
      work_log: {
        ...baseRow,
        project_id: null,
        duration_minutes: null,
        participants: [],
        notes: null,
      },
    });

    expect(parsed?.workLog).toMatchObject({
      projectId: null,
      durationMinutes: null,
      participants: [],
      notes: null,
    });
  });

  it("returns null for malformed payloads or unsupported actions", () => {
    expect(parseWorkLogChange(null)).toBeNull();
    expect(parseWorkLogChange({ action: "upsert", work_log: baseRow })).toBeNull();
    expect(
      parseWorkLogChange({ action: "insert", work_log: { ...baseRow, kind: "invalid" } }),
    ).toBeNull();
    expect(parseWorkLogChange({ action: "insert" })).toBeNull();
  });
});
