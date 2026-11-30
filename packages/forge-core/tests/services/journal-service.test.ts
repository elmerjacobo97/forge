import { describe, expect, it } from "vitest";
import { createJournalService, mapRowToJournalEntry } from "../../src/journal-service.js";
import { createDevBoardMockClient } from "../helpers/insforge-client.js";

type Row = Record<string, unknown>;

const TIME_ZONE = "America/Lima";
const WEEK_START = "2026-11-09";
const PROJECT_A = "11111111-1111-4111-8111-111111111111";
const PROJECT_B = "22222222-2222-4222-8222-222222222222";

const projects: Row[] = [
  { id: PROJECT_A, name: "Alpha", description: "", created_at: "2026-10-01T00:00:00.000Z" },
  { id: PROJECT_B, name: "Beta", description: "", created_at: "2026-10-02T00:00:00.000Z" },
];

function ticketRow(overrides: Row = {}): Row {
  return {
    id: "ticket-1",
    project_id: PROJECT_A,
    title: "Ship journal",
    description: "",
    column_id: "in_progress",
    position: 0,
    priority: "med",
    created_at: "2026-11-01T00:00:00.000Z",
    timer_started_at: null,
    total_elapsed_ms: 0,
    is_paused: false,
    last_moved_at: "2026-11-09T15:00:00.000Z",
    branch: null,
    pr_url: null,
    responsible_name: null,
    start_date: null,
    due_date: null,
    complexity: null,
    ...overrides,
  };
}

function eventRow(id: string, occurredAt: string, ticketId = "ticket-1"): Row {
  return {
    id,
    ticket_id: ticketId,
    event_type: "moved",
    from_column: "todo",
    to_column: "in_progress",
    occurred_at: occurredAt,
  };
}

function entryRow(id: string, entryDate: string, overrides: Row = {}): Row {
  return {
    id,
    entry_date: entryDate,
    kind: "task",
    body: `Entry ${id}`,
    project_id: null,
    created_at: "2026-11-10T12:00:00.000Z",
    updated_at: "2026-11-10T12:00:00.000Z",
    ...overrides,
  };
}

function meetingRow(id: string, meetingAt: string, overrides: Row = {}): Row {
  return { id, title: `Meeting ${id}`, meeting_at: meetingAt, project_id: null, ...overrides };
}

function serviceWith(options: Parameters<typeof createDevBoardMockClient>[0]) {
  const { client } = createDevBoardMockClient({ projects, ...options });
  return createJournalService({ client, timeZone: TIME_ZONE });
}

describe("mapRowToJournalEntry", () => {
  it("maps a row to the shared shape", () => {
    expect(mapRowToJournalEntry(entryRow("e1", "2026-11-10", { project_id: PROJECT_A }))).toEqual({
      id: "e1",
      entryDate: "2026-11-10",
      kind: "task",
      body: "Entry e1",
      projectId: PROJECT_A,
      createdAt: "2026-11-10T12:00:00.000Z",
      updatedAt: "2026-11-10T12:00:00.000Z",
    });
  });

  it("rejects an unknown kind", () => {
    expect(() => mapRowToJournalEntry(entryRow("e1", "2026-11-10", { kind: "call" }))).toThrow(
      /kind must be one of/,
    );
  });
});

describe("journalService.weekLog", () => {
  it("always returns seven days from Monday to Sunday, even when empty", async () => {
    const log = await serviceWith({}).weekLog({ weekStart: WEEK_START });
    expect(log.weekStart).toBe("2026-11-09");
    expect(log.weekEnd).toBe("2026-11-15");
    expect(log.days.map((day) => day.date)).toEqual([
      "2026-11-09",
      "2026-11-10",
      "2026-11-11",
      "2026-11-12",
      "2026-11-13",
      "2026-11-14",
      "2026-11-15",
    ]);
    expect(log.days.every((day) => day.entries.length + day.meetings.length === 0)).toBe(true);
  });

  it("places a ticket with activity on two days in both days with only that day's events", async () => {
    const log = await serviceWith({
      tickets: [ticketRow()],
      events: [
        eventRow("ev-mon", "2026-11-09T15:00:00.000Z"),
        eventRow("ev-wed", "2026-11-11T15:00:00.000Z"),
      ],
    }).weekLog({ weekStart: WEEK_START });

    const withTickets = log.days.filter((day) => day.tickets.length > 0);
    expect(withTickets.map((day) => day.date)).toEqual(["2026-11-09", "2026-11-11"]);
    expect(withTickets[0]?.tickets[0]?.events.map((event) => event.id)).toEqual(["ev-mon"]);
    expect(withTickets[1]?.tickets[0]?.events.map((event) => event.id)).toEqual(["ev-wed"]);
  });

  it("assigns a meeting near midnight to the day in the configured time zone", async () => {
    const log = await serviceWith({
      meetings: [
        meetingRow("late", "2026-11-10T04:59:00.000Z"),
        meetingRow("early", "2026-11-10T05:00:00.000Z"),
      ],
    }).weekLog({ weekStart: WEEK_START });

    const byDate = Object.fromEntries(
      log.days.map((day) => [day.date, day.meetings.map((meeting) => meeting.id)]),
    );
    expect(byDate["2026-11-09"]).toEqual(["late"]);
    expect(byDate["2026-11-10"]).toEqual(["early"]);
  });

  it("honors an explicit time zone over the default", async () => {
    const log = await serviceWith({
      meetings: [meetingRow("m", "2026-11-10T04:59:00.000Z")],
    }).weekLog({ weekStart: WEEK_START, timeZone: "UTC" });
    expect(log.days[1]?.meetings.map((meeting) => meeting.id)).toEqual(["m"]);
  });

  it("excludes backlog tickets", async () => {
    const log = await serviceWith({
      tickets: [ticketRow({ column_id: "backlog" })],
      events: [eventRow("ev", "2026-11-09T15:00:00.000Z")],
    }).weekLog({ weekStart: WEEK_START });
    expect(log.days.every((day) => day.tickets.length === 0)).toBe(true);
  });

  it("orders a day's entries by creation time and keeps the entry date as written", async () => {
    const log = await serviceWith({
      entries: [
        entryRow("second", "2026-11-11", { created_at: "2026-11-12T10:00:00.000Z" }),
        entryRow("first", "2026-11-11", { created_at: "2026-11-11T10:00:00.000Z" }),
        entryRow("outside", "2026-11-16"),
      ],
    }).weekLog({ weekStart: WEEK_START });
    expect(log.days[2]?.entries.map((entry) => entry.id)).toEqual(["first", "second"]);
  });

  it("limits entries, meetings and tickets to the project filter", async () => {
    const log = await serviceWith({
      tickets: [ticketRow(), ticketRow({ id: "ticket-2", project_id: PROJECT_B, title: "Other" })],
      events: [
        eventRow("ev-a", "2026-11-09T15:00:00.000Z", "ticket-1"),
        eventRow("ev-b", "2026-11-09T15:00:00.000Z", "ticket-2"),
      ],
      entries: [
        entryRow("in", "2026-11-09", { project_id: PROJECT_A }),
        entryRow("out", "2026-11-09", { project_id: PROJECT_B }),
      ],
      meetings: [
        meetingRow("in", "2026-11-09T15:00:00.000Z", { project_id: PROJECT_A }),
        meetingRow("out", "2026-11-09T15:00:00.000Z", { project_id: PROJECT_B }),
      ],
    }).weekLog({ weekStart: WEEK_START, projectId: PROJECT_A });

    const monday = log.days[0];
    expect(monday?.entries.map((entry) => entry.id)).toEqual(["in"]);
    expect(monday?.meetings.map((meeting) => meeting.id)).toEqual(["in"]);
    expect(monday?.meetings[0]?.project).toEqual({ id: PROJECT_A, name: "Alpha" });
    expect(monday?.tickets.map((entry) => entry.ticket.id)).toEqual(["ticket-1"]);
  });
});
