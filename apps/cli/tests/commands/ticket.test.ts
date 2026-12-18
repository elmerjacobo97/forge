import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Ticket, TicketTimeEntry } from "@forge/core";

const mocks = vi.hoisted(() => ({
  createAuthedClient: vi.fn(),
  createAuthedDevBoardService: vi.fn(),
  createDevBoardService: vi.fn(),
  createProjectsService: vi.fn(),
  createActivityService: vi.fn(),
  createTicket: vi.fn(),
  listTickets: vi.fn(),
  updateTicket: vi.fn(),
  adjustTicketTime: vi.fn(),
  listTimeEntries: vi.fn(),
  getProject: vi.fn(),
  listProjects: vi.fn(),
  listEvents: vi.fn(),
  listCommentsInRange: vi.fn(),
  listWorkLogsInRange: vi.fn(),
}));

vi.mock("../../src/supabase.js", () => ({
  createAuthedClient: mocks.createAuthedClient,
  createAuthedDevBoardService: mocks.createAuthedDevBoardService,
}));

vi.mock("@forge/core", async () => {
  const actual = await vi.importActual<typeof import("@forge/core")>("@forge/core");
  return {
    ...actual,
    createDevBoardService: mocks.createDevBoardService,
    createProjectsService: mocks.createProjectsService,
    createActivityService: mocks.createActivityService,
  };
});

import { runTicket } from "../../src/commands/ticket.js";

const sampleTicket: Ticket = {
  id: "t1",
  projectId: "p1",
  title: "Ticket planning",
  description: "",
  column: "todo",
  position: 1000,
  priority: "med",
  createdAt: "2026-09-28T00:00:00.000Z",
  timerStartedAt: null,
  totalElapsedMs: 0,
  isPaused: false,
  lastMovedAt: "2026-09-28T00:00:00.000Z",
  branch: null,
  prUrl: null,
  responsibleName: null,
  startDate: null,
  dueDate: null,
  complexity: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  process.exitCode = 0;

  mocks.createAuthedClient.mockResolvedValue({ client: {} });
  mocks.createAuthedDevBoardService.mockResolvedValue({
    update: mocks.updateTicket,
    adjustTime: mocks.adjustTicketTime,
    listTimeEntries: mocks.listTimeEntries,
  });
  mocks.createDevBoardService.mockReturnValue({
    create: mocks.createTicket,
    list: mocks.listTickets,
  });
  mocks.createProjectsService.mockReturnValue({
    get: mocks.getProject,
    list: mocks.listProjects,
  });
  mocks.createActivityService.mockReturnValue({
    listEvents: mocks.listEvents,
    listCommentsInRange: mocks.listCommentsInRange,
    listWorkLogsInRange: mocks.listWorkLogsInRange,
  });
  mocks.createTicket.mockResolvedValue(sampleTicket);
  mocks.listTickets.mockResolvedValue([sampleTicket]);
  mocks.updateTicket.mockResolvedValue(sampleTicket);
  mocks.adjustTicketTime.mockResolvedValue(sampleTicket);
  mocks.listTimeEntries.mockResolvedValue([]);
  mocks.getProject.mockResolvedValue({ id: "p1", name: "Forge" });
  mocks.listProjects.mockResolvedValue([{ id: "p1", name: "Forge" }]);
  mocks.listEvents.mockResolvedValue([]);
  mocks.listCommentsInRange.mockResolvedValue([]);
  mocks.listWorkLogsInRange.mockResolvedValue([]);

  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

const sampleTimeEntries: TicketTimeEntry[] = [
  {
    id: "entry-1",
    ticketId: "t1",
    startedAt: "2026-09-28T21:00:00.000Z",
    endedAt: "2026-09-28T21:45:00.000Z",
    durationMs: 2_700_000,
  },
];

describe("ticket time entries", () => {
  it("lists a ticket's entries in text format", async () => {
    mocks.listTimeEntries.mockResolvedValue(sampleTimeEntries);

    await runTicket(["time-entries", "t1"]);

    expect(mocks.listTimeEntries).toHaveBeenCalledWith("t1");
    expect(process.stdout.write).toHaveBeenCalledWith(expect.stringContaining("entry-1"));
    expect(process.stdout.write).toHaveBeenCalledWith(expect.stringContaining("45:00"));
  });

  it("supports JSON output and reports a missing ticket id", async () => {
    mocks.listTimeEntries.mockResolvedValue(sampleTimeEntries);
    await runTicket(["time-entries", "t1", "--json"]);

    expect(process.stdout.write).toHaveBeenCalledWith(
      `${JSON.stringify(sampleTimeEntries, null, 2)}\n`,
    );

    process.exitCode = 0;
    await runTicket(["time-entries"]);
    expect(mocks.listTimeEntries).toHaveBeenCalledTimes(1);
    expect(process.exitCode).toBe(1);
  });
});

describe("ticket adjust-time", () => {
  it("adds a manual time entry and resolves a past date to local end of day", async () => {
    await runTicket(["adjust-time", "t1", "--add", "45m", "--date", "2000-01-01"]);

    expect(mocks.adjustTicketTime).toHaveBeenCalledWith({
      id: "t1",
      add: 45 * 60_000,
      endedAt: new Date(2000, 0, 1, 23, 59, 59).toISOString(),
    });
  });

  it("adds a session for today without forcing an end timestamp", async () => {
    await runTicket(["adjust-time", "t1", "--add", "30m"]);

    expect(mocks.adjustTicketTime).toHaveBeenCalledWith({ id: "t1", add: 30 * 60_000 });
  });

  it("updates a specific entry and allows zero duration to remove it", async () => {
    await runTicket(["adjust-time", "--update-entry", "entry-1", "0m", "t1"]);

    expect(mocks.adjustTicketTime).toHaveBeenCalledWith({
      id: "t1",
      updateEntry: { entryId: "entry-1", durationMs: 0 },
    });
  });

  it("deletes a specific entry", async () => {
    await runTicket(["adjust-time", "t1", "--delete-entry", "entry-1"]);

    expect(mocks.adjustTicketTime).toHaveBeenCalledWith({ id: "t1", deleteEntry: "entry-1" });
  });

  it("preserves the existing adjustment flags", async () => {
    const cases = [
      { args: ["--set", "30m"], expected: { set: 30 * 60_000 } },
      { args: ["--set-total", "1h"], expected: { setTotal: 60 * 60_000 } },
      { args: ["--remove-last"], expected: { removeLast: true } },
      { args: ["--stop-with", "1h"], expected: { stopWith: 60 * 60_000 } },
    ];

    for (const { args, expected } of cases) {
      await runTicket(["adjust-time", "t1", ...args]);
      expect(mocks.adjustTicketTime).toHaveBeenLastCalledWith({ id: "t1", ...expected });
    }

    await runTicket(["adjust-time", "t1", "--stop-at", "now"]);
    expect(mocks.adjustTicketTime).toHaveBeenLastCalledWith({
      id: "t1",
      stopAt: expect.any(String),
    });
  });

  it("rejects invalid or incomplete new flags before contacting the service", async () => {
    const invalidArgs = [
      ["adjust-time", "t1", "--add", "0m"],
      ["adjust-time", "t1", "--add", "30m", "--date", "2999-01-01"],
      ["adjust-time", "t1", "--add", "30m", "--date", "2026-02-30"],
      ["adjust-time", "t1", "--add"],
      ["adjust-time", "t1", "--update-entry", "entry-1"],
      ["adjust-time", "t1", "--delete-entry"],
      ["adjust-time", "t1", "--date", "2000-01-01", "--set", "1h"],
      ["adjust-time", "t1", "--add", "30m", "--delete-entry", "entry-1"],
    ];

    for (const args of invalidArgs) {
      process.exitCode = 0;
      await runTicket(args);
      expect(process.exitCode).toBe(1);
    }

    expect(mocks.adjustTicketTime).not.toHaveBeenCalled();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

describe("ticket planning flags", () => {
  it("passes complexity and offset-aware dates to ticket creation", async () => {
    await runTicket([
      "create",
      "--project-id",
      "p1",
      "--title",
      "Plan release",
      "--complexity",
      "high",
      "--start-date",
      "2026-09-28T21:29:00-06:00",
      "--due-date",
      "2026-10-02T17:00:00-06:00",
    ]);

    expect(mocks.getProject).toHaveBeenCalledWith("p1");
    expect(mocks.createTicket).toHaveBeenCalledWith(
      expect.objectContaining({
        complexity: "high",
        startDate: "2026-09-28T21:29:00-06:00",
        dueDate: "2026-10-02T17:00:00-06:00",
      }),
    );
  });

  it("rejects dates without an explicit offset before contacting services", async () => {
    await runTicket([
      "create",
      "--project-id",
      "p1",
      "--title",
      "Plan release",
      "--start-date",
      "2026-09-28T21:29:00",
      "--json",
    ]);

    expect(mocks.createAuthedClient).not.toHaveBeenCalled();
    expect(mocks.createTicket).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
    expect(process.stderr.write).toHaveBeenCalledWith(expect.stringContaining('"error"'));
  });

  it("passes planning updates while omitting fields the user did not change", async () => {
    await runTicket([
      "update",
      "t1",
      "--complexity",
      "medium",
      "--start-date",
      "2026-09-28T21:29:00-06:00",
    ]);

    expect(mocks.updateTicket).toHaveBeenCalledWith("t1", {
      complexity: "medium",
      startDate: "2026-09-28T21:29:00-06:00",
    });
  });

  it("accepts clear flags before the ticket id and clears only explicit fields", async () => {
    await runTicket([
      "update",
      "--clear-start-date",
      "--clear-due-date",
      "--clear-complexity",
      "t1",
    ]);

    expect(mocks.updateTicket).toHaveBeenCalledWith("t1", {
      clearStartDate: true,
      clearDueDate: true,
      clearComplexity: true,
    });
  });

  it("rejects setting and clearing the same planning field together", async () => {
    await runTicket([
      "update",
      "t1",
      "--start-date",
      "2026-09-28T21:29:00-06:00",
      "--clear-start-date",
    ]);

    expect(mocks.updateTicket).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });

  it("keeps planning fields out of unrelated partial updates", async () => {
    await runTicket(["update", "t1", "--title", "Renamed"]);

    expect(mocks.updateTicket).toHaveBeenCalledWith("t1", { title: "Renamed" });
  });
});

describe("ticket report", () => {
  it("emits { window, summary, tickets, workLogs } in JSON and respects projectId", async () => {
    mocks.listWorkLogsInRange.mockResolvedValue([
      {
        id: "wl-1",
        projectId: "p1",
        summary: "Weekly sync",
        kind: "meeting",
        durationMinutes: 30,
        participants: ["alice"],
        notes: null,
        occurredAt: "2026-09-10T15:00:00.000Z",
        createdAt: "2026-09-10T15:00:00.000Z",
        updatedAt: "2026-09-10T15:00:00.000Z",
      },
    ]);

    await runTicket(["report", "--days", "7", "--project-id", "p1", "--json"]);

    expect(mocks.listWorkLogsInRange).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      "p1",
    );
    const written = (process.stdout.write as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(written);
    expect(parsed.window).toEqual({ from: parsed.from, to: parsed.to, days: 7 });
    expect(parsed.summary).toEqual({ ticketCount: 0, workLogCount: 1, workLogMinutes: 30 });
    expect(parsed.workLogs).toHaveLength(1);
    expect(parsed.workLogs[0].project).toEqual({ id: "p1", name: "Forge" });
  });
});
