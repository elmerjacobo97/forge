import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createWorkLogsService, mapRowToWorkLog } from "../../src/work-logs-service.js";

const row = {
  id: "a1b2c3d4-0000-4000-8000-000000000001",
  project_id: null,
  summary: "Weekly sync with team",
  kind: "meeting",
  duration_minutes: 30,
  participants: ["alice", "bob"],
  notes: "Discussed Q4 milestones.",
  occurred_at: "2026-12-16T15:00:00.000Z",
  created_at: "2026-12-16T15:05:00.000Z",
  updated_at: "2026-12-16T15:05:00.000Z",
};

const workLog = {
  id: row.id,
  projectId: null,
  summary: row.summary,
  kind: "meeting" as const,
  durationMinutes: 30,
  participants: ["alice", "bob"],
  notes: "Discussed Q4 milestones.",
  occurredAt: row.occurred_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
};

function createWorkLogsClient(data: unknown, existingRow: unknown = row) {
  const response = { data, error: null };
  const query = {
    eq: vi.fn(),
    gte: vi.fn(),
    lte: vi.fn(),
    contains: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    select: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue({ data: existingRow, error: null }),
    single: vi.fn().mockResolvedValue({ data: Array.isArray(data) ? data[0] : data, error: null }),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(response).then(resolve),
  };
  for (const key of [
    "eq",
    "gte",
    "lte",
    "contains",
    "or",
    "order",
    "range",
    "insert",
    "update",
    "delete",
    "select",
  ] as const) {
    query[key].mockReturnValue(query);
  }
  const from = vi.fn(() => query);
  return { client: { from } as unknown as SupabaseClient, from, query };
}

describe("mapRowToWorkLog", () => {
  it("maps a row to the shared shape", () => {
    expect(mapRowToWorkLog(row)).toEqual(workLog);
  });

  it("rejects malformed kind, duration_minutes, or participants", () => {
    expect(() => mapRowToWorkLog({ ...row, kind: "invalid" })).toThrow(/kind must be one of/);
    expect(() => mapRowToWorkLog({ ...row, participants: "alice" })).toThrow(
      /participants must be a string array/,
    );
    expect(() => mapRowToWorkLog({ ...row, duration_minutes: "30" })).toThrow(
      /duration_minutes must be a number or null/,
    );
  });
});

describe("workLogsService.list", () => {
  it("lists work logs ordered by occurred_at desc without filters", async () => {
    const { client, from, query } = createWorkLogsClient([row]);

    await expect(createWorkLogsService({ client }).list()).resolves.toEqual([workLog]);
    expect(from).toHaveBeenCalledWith("work_logs");
    expect(query.order).toHaveBeenCalledWith("occurred_at", { ascending: false });
    expect(query.eq).not.toHaveBeenCalled();
  });

  it("applies from, to, kind, projectId, participant, q, and pagination filters", async () => {
    const { client, query } = createWorkLogsClient([row]);

    await createWorkLogsService({ client }).list({
      from: "2026-12-14T00:00:00.000Z",
      to: "2026-12-20T23:59:59.000Z",
      kind: "meeting",
      projectId: "p-1",
      participant: "Alice",
      q: "50%_sync",
      limit: 10,
      offset: 5,
    });

    expect(query.gte).toHaveBeenCalledWith("occurred_at", "2026-12-14T00:00:00.000Z");
    expect(query.lte).toHaveBeenCalledWith("occurred_at", "2026-12-20T23:59:59.000Z");
    expect(query.eq).toHaveBeenCalledWith("kind", "meeting");
    expect(query.eq).toHaveBeenCalledWith("project_id", "p-1");
    expect(query.contains).toHaveBeenCalledWith("participants", ["alice"]);
    expect(query.or).toHaveBeenCalledWith(
      'summary.ilike."%50\\\\%\\\\_sync%",notes.ilike."%50\\\\%\\\\_sync%"',
    );
    expect(query.range).toHaveBeenCalledWith(5, 14);
  });
});

describe("workLogsService CRUD", () => {
  it("creates a work log with defaults and optional fields", async () => {
    const { client, query } = createWorkLogsClient(row);

    const created = await createWorkLogsService({ client }).create({
      summary: "Weekly sync with team",
      kind: "meeting",
      durationMinutes: 30,
      participants: ["alice", "bob"],
      notes: "Discussed Q4 milestones.",
      occurredAt: row.occurred_at,
    });

    expect(created).toEqual(workLog);
    expect(query.insert).toHaveBeenCalledWith([
      {
        summary: "Weekly sync with team",
        kind: "meeting",
        project_id: null,
        duration_minutes: 30,
        participants: ["alice", "bob"],
        notes: "Discussed Q4 milestones.",
        occurred_at: row.occurred_at,
      },
    ]);
  });

  it("merges addParticipants and removeParticipants on update", async () => {
    const updatedRow = { ...row, participants: ["bob", "carlos"] };
    const { client, query } = createWorkLogsClient(updatedRow, row);

    const updated = await createWorkLogsService({ client }).update(row.id, {
      addParticipants: [" Carlos ", "bob"],
      removeParticipants: ["ALICE"],
    });

    expect(updated.participants).toEqual(["bob", "carlos"]);
    expect(query.update).toHaveBeenCalledWith({
      participants: ["bob", "carlos"],
    });
  });

  it("rejects conflicting participant fields and missing records", async () => {
    const { client } = createWorkLogsClient([], null);

    await expect(
      createWorkLogsService({ client }).update(row.id, {
        participants: ["alice"],
        addParticipants: ["bob"],
      }),
    ).rejects.toThrow(/Cannot combine participants/);

    await expect(createWorkLogsService({ client }).get(row.id)).rejects.toThrow(
      "Work log not found.",
    );
  });

  it("deletes an existing work log", async () => {
    const { client, query } = createWorkLogsClient(null, row);

    await createWorkLogsService({ client }).delete(row.id);
    expect(query.delete).toHaveBeenCalled();
    expect(query.eq).toHaveBeenCalledWith("id", row.id);
  });
});
