import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

interface FixtureTables {
  dev_board_projects: Row[];
  dev_board_tickets: Row[];
  dev_board_ticket_comments: Row[];
  dev_board_events: Row[];
  dev_board_time_entries: Row[];
  work_logs: Row[];
}

const state = vi.hoisted(() => ({
  tables: {
    dev_board_projects: [],
    dev_board_tickets: [],
    dev_board_ticket_comments: [],
    dev_board_events: [],
    dev_board_time_entries: [],
    work_logs: [],
  } as FixtureTables,
  errors: {} as Partial<Record<keyof FixtureTables, { message: string }>>,
}));

function createTableBuilder(table: keyof FixtureTables, rows: Row[]) {
  const filters: Array<(row: Row) => boolean> = [];
  let orderBy: { column: string; ascending: boolean } | null = null;

  const execute = async () => {
    const tableError = state.errors[table];
    if (tableError) {
      return { data: null, error: tableError };
    }
    let result = rows.filter((row) => filters.every((predicate) => predicate(row)));
    if (orderBy) {
      const { column, ascending } = orderBy;
      result = [...result].sort((a, b) => {
        const left = String(a[column] ?? "");
        const right = String(b[column] ?? "");
        return ascending ? left.localeCompare(right) : right.localeCompare(left);
      });
    }
    return { data: result, error: null };
  };

  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn((column: string, value: unknown) => {
      filters.push((row) => row[column] === value);
      return builder;
    }),
    in: vi.fn((column: string, values: unknown[]) => {
      filters.push((row) => values.includes(row[column]));
      return builder;
    }),
    gte: vi.fn((column: string, value: string) => {
      filters.push((row) => String(row[column] ?? "") >= value);
      return builder;
    }),
    lte: vi.fn((column: string, value: string) => {
      filters.push((row) => String(row[column] ?? "") <= value);
      return builder;
    }),
    order: vi.fn((column: string, options?: { ascending?: boolean }) => {
      orderBy = { column, ascending: options?.ascending ?? true };
      return builder;
    }),
    then: (
      onFulfilled: (value: { data: Row[] | null; error: { message: string } | null }) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => execute().then(onFulfilled, onRejected),
  };

  return builder;
}

const database = vi.hoisted(() => ({
  from: vi.fn((table: keyof FixtureTables) =>
    createTableBuilder(table, state.tables[table] ?? []),
  ),
}));

const createSupabaseServerClient = vi.hoisted(() => vi.fn(async () => database));

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient }));

import { todayService } from "./today-service";

function resetFixtures(overrides: Partial<FixtureTables> = {}) {
  state.errors = {};
  state.tables = {
    dev_board_projects: [],
    dev_board_tickets: [],
    dev_board_ticket_comments: [],
    dev_board_events: [],
    dev_board_time_entries: [],
    work_logs: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  resetFixtures();
});

describe("todayService.fetchTodayData", () => {
  it("excludes archived projects, sorts active in-progress tickets first, filters today work logs, and computes weekly totals", async () => {
    const now = new Date("2026-12-18T15:00:00.000Z"); // Friday 2026-12-18 UTC (week 2026-12-14 to 2026-12-20)

    resetFixtures({
      dev_board_projects: [
        { id: "proj-1", name: "Forge", status: "in_progress" },
        { id: "proj-2", name: "Mobile", status: "completed" },
        { id: "proj-archived", name: "Legacy", status: "archived" },
      ],
      dev_board_tickets: [
        {
          id: "t-paused-recent",
          project_id: "proj-1",
          title: "Paused recent",
          column_id: "in_progress",
          priority: "med",
          is_paused: true,
          timer_started_at: null,
          total_elapsed_ms: 1_800_000,
          last_moved_at: "2026-12-18T12:00:00.000Z",
          pr_url: null,
        },
        {
          id: "t-running-older",
          project_id: "proj-2",
          title: "Running older",
          column_id: "in_progress",
          priority: "low",
          is_paused: false,
          timer_started_at: "2026-12-18T09:00:00.000Z",
          total_elapsed_ms: 600_000,
          last_moved_at: "2026-12-18T09:00:00.000Z",
          pr_url: null,
        },
        {
          id: "t-running-newest",
          project_id: "proj-1",
          title: "Running newest",
          column_id: "in_progress",
          priority: "high",
          is_paused: false,
          timer_started_at: "2026-12-18T11:00:00.000Z",
          total_elapsed_ms: 3_600_000,
          last_moved_at: "2026-12-18T11:00:00.000Z",
          pr_url: "https://github.com/acme/forge/pull/42",
        },
        {
          id: "t-archived",
          project_id: "proj-archived",
          title: "Should be excluded",
          column_id: "in_progress",
          priority: "high",
          is_paused: false,
          timer_started_at: "2026-12-18T14:00:00.000Z",
          total_elapsed_ms: 900_000,
          last_moved_at: "2026-12-18T14:00:00.000Z",
          pr_url: null,
        },
        {
          id: "t-review",
          project_id: "proj-1",
          title: "Ready for review",
          column_id: "review",
          priority: "med",
          is_paused: true,
          timer_started_at: null,
          total_elapsed_ms: 1_200_000,
          last_moved_at: "2026-12-17T16:00:00.000Z",
          pr_url: "https://github.com/acme/forge/pull/40",
        },
        {
          id: "t-done",
          project_id: "proj-1",
          title: "Shipped feature",
          column_id: "done",
          priority: "med",
          is_paused: true,
          timer_started_at: null,
          total_elapsed_ms: 7_200_000, // 2h total, no week entries -> fallback to totalElapsedMs
          last_moved_at: "2026-12-16T10:00:00.000Z",
          pr_url: null,
        },
      ],
      dev_board_ticket_comments: [
        {
          ticket_id: "t-review",
          body: "Ready for final check",
          author: "agent",
          created_at: "2026-12-17T17:00:00.000Z",
        },
      ],
      dev_board_events: [
        { ticket_id: "t-done", occurred_at: "2026-12-16T10:00:00.000Z" },
      ],
      dev_board_time_entries: [
        {
          ticket_id: "t-running-newest",
          duration_ms: 1_800_000, // 30m in week (prefer weekElapsedMs over totalElapsedMs)
          ended_at: "2026-12-18T11:30:00.000Z",
        },
      ],
      work_logs: [
        {
          id: "wl-today-2",
          project_id: "proj-1",
          summary: "Afternoon sync",
          kind: "meeting",
          duration_minutes: 30,
          participants: ["ana"],
          notes: null,
          occurred_at: "2026-12-18T14:00:00.000Z",
          created_at: "2026-12-18T14:00:00.000Z",
          updated_at: "2026-12-18T14:00:00.000Z",
        },
        {
          id: "wl-today-1",
          project_id: null,
          summary: "Morning triage",
          kind: "support",
          duration_minutes: 15,
          participants: [],
          notes: null,
          occurred_at: "2026-12-18T09:00:00.000Z",
          created_at: "2026-12-18T09:00:00.000Z",
          updated_at: "2026-12-18T09:00:00.000Z",
        },
        {
          id: "wl-earlier-week",
          project_id: "proj-2",
          summary: "Architecture review",
          kind: "review",
          duration_minutes: 60,
          participants: ["luis"],
          notes: null,
          occurred_at: "2026-12-15T16:00:00.000Z",
          created_at: "2026-12-15T16:00:00.000Z",
          updated_at: "2026-12-15T16:00:00.000Z",
        },
      ],
    });

    const data = await todayService.fetchTodayData(now);

    expect(data.todayDate).toBe("2026-12-18");
    expect(data.inProgressTickets.map((ticket) => ticket.id)).toEqual([
      "t-running-newest",
      "t-running-older",
      "t-paused-recent",
    ]);
    expect(data.inProgressTickets[0]).toMatchObject({
      projectName: "Forge",
      isPaused: false,
      totalElapsedMs: 3_600_000 + 4 * 3_600_000, // persisted 1h + 4h running since 11:00Z
      prUrl: "https://github.com/acme/forge/pull/42",
    });

    expect(data.reviewInbox).toHaveLength(1);
    expect(data.reviewInbox[0]?.ticketId).toBe("t-review");

    expect(data.todayWorkLogs.map((log) => log.id)).toEqual(["wl-today-2", "wl-today-1"]);

    expect(data.weekly).toMatchObject({
      weekStart: "2026-12-14",
      weekEnd: "2026-12-20",
      activeTicketCount: 3, // t-running-newest (time entry), t-review (comment), t-done (event)
      completedTicketCount: 1, // t-done
      workLogCount: 3,
      devElapsedMs: 1_800_000 + 1_200_000 + 7_200_000, // weekElapsedMs when > 0, else totalElapsedMs
      workLogMinutes: 105,
    });
  });

  it("returns empty arrays and zeroed weekly totals when there is no activity", async () => {
    const now = new Date("2026-12-18T10:00:00.000Z");

    const data = await todayService.fetchTodayData(now);

    expect(data.todayDate).toBe("2026-12-18");
    expect(data.inProgressTickets).toEqual([]);
    expect(data.reviewInbox).toEqual([]);
    expect(data.todayWorkLogs).toEqual([]);
    expect(data.projects).toEqual([]);
    expect(data.weekly).toMatchObject({
      weekStart: "2026-12-14",
      weekEnd: "2026-12-20",
      activeTicketCount: 0,
      completedTicketCount: 0,
      workLogCount: 0,
      devElapsedMs: 0,
      workLogMinutes: 0,
      tickets: [],
      workLogs: [],
    });
  });

  it("handles null duration_minutes, breaks ties by ticket id, and uses UTC date near midnight", async () => {
    const now = new Date("2026-12-18T23:30:00.000Z");
    resetFixtures({
      dev_board_projects: [{ id: "proj-1", name: "Forge", status: "in_progress" }],
      dev_board_tickets: [
        {
          id: "ticket-b",
          project_id: "proj-1",
          title: "Ticket B",
          column_id: "in_progress",
          priority: "med",
          is_paused: true,
          timer_started_at: null,
          total_elapsed_ms: 0,
          last_moved_at: "2026-12-18T10:00:00.000Z",
          pr_url: null,
        },
        {
          id: "ticket-a",
          project_id: "proj-1",
          title: "Ticket A",
          column_id: "in_progress",
          priority: "med",
          is_paused: true,
          timer_started_at: null,
          total_elapsed_ms: 0,
          last_moved_at: "2026-12-18T10:00:00.000Z",
          pr_url: null,
        },
      ],
      work_logs: [
        {
          id: "wl-null-duration",
          project_id: null,
          summary: "Quick check-in",
          kind: "other",
          duration_minutes: null,
          participants: [],
          notes: null,
          occurred_at: "2026-12-18T23:15:00.000Z",
          created_at: "2026-12-18T23:15:00.000Z",
          updated_at: "2026-12-18T23:15:00.000Z",
        },
      ],
    });

    const data = await todayService.fetchTodayData(now);

    expect(data.todayDate).toBe("2026-12-18");
    expect(data.inProgressTickets.map((t) => t.id)).toEqual(["ticket-a", "ticket-b"]);
    expect(data.todayWorkLogs).toHaveLength(1);
    expect(data.weekly.workLogMinutes).toBe(0);
  });

  it("propagates Supabase errors when loading in-progress tickets or projects", async () => {
    state.errors.dev_board_tickets = { message: "tickets db down" };
    await expect(
      todayService.fetchTodayData(new Date("2026-12-18T10:00:00.000Z")),
    ).rejects.toThrow("tickets db down");

    resetFixtures({
      dev_board_tickets: [
        {
          id: "t-1",
          project_id: "proj-1",
          title: "Ticket",
          column_id: "in_progress",
          priority: "med",
          is_paused: true,
          timer_started_at: null,
          total_elapsed_ms: 0,
          last_moved_at: "2026-12-18T10:00:00.000Z",
          pr_url: null,
        },
      ],
    });
    state.errors.dev_board_projects = { message: "projects db down" };
    await expect(
      todayService.fetchTodayData(new Date("2026-12-18T10:00:00.000Z")),
    ).rejects.toThrow("projects db down");
  });
});
