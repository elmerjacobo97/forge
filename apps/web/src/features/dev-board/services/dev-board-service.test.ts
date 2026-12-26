import { beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
const createSupabaseServerClient = vi.hoisted(() => vi.fn(async () => database));

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient }));

import type { TicketInput } from "../schemas/ticket";
import { COLUMNS, type Ticket } from "../types/board";
import { TICKET_COLUMNS } from "../utils/ticket-row";
import { devBoardService } from "./dev-board-service";

interface QueryResult {
  data: unknown;
  error?: unknown;
  count?: number | null;
}

function createQueryMock(result: QueryResult) {
  const query: Record<string, ReturnType<typeof vi.fn>> & {
    then?: (resolve: (value: QueryResult) => unknown) => unknown;
  } = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    in: vi.fn(),
    insert: vi.fn(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
    single: vi.fn(),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.insert.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  query.range.mockResolvedValue(result);
  query.in.mockResolvedValue(result);
  query.maybeSingle.mockResolvedValue(result);
  query.single.mockResolvedValue(result);
  query.then = (resolve) => Promise.resolve(result).then(resolve);
  return query;
}

function routeTables(
  tickets: ReturnType<typeof createQueryMock>,
  comments?: ReturnType<typeof createQueryMock>,
) {
  database.from.mockImplementation((table: string) =>
    table === "dev_board_ticket_comments" && comments ? comments : tickets,
  );
}

const ticketRow = {
  id: "ticket-1",
  project_id: "project-1",
  title: "Ship CLI tickets",
  description: "",
  column_id: "todo",
  position: 0,
  priority: "med",
  created_at: "2026-09-01T00:00:00.000Z",
  timer_started_at: null,
  total_elapsed_ms: 0,
  is_paused: false,
  last_moved_at: "2026-09-01T00:00:00.000Z",
  branch: "dev/handoff",
  pr_url: "https://github.com/acme/forge/pull/17",
  responsible_name: "Ada Lovelace",
  start_date: null,
  due_date: null,
  complexity: null,
};

const commentRow = {
  id: "comment-1",
  ticket_id: "ticket-1",
  body: "Handoff notes",
  author: "user",
  created_at: "2026-09-02T00:00:00.000Z",
};

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: "ticket-1",
    projectId: "project-1",
    title: "Ship CLI tickets",
    description: "",
    column: "todo",
    position: 0,
    priority: "med",
    createdAt: "2026-09-01T00:00:00.000Z",
    timerStartedAt: null,
    totalElapsedMs: 0,
    isPaused: false,
    lastMovedAt: "2026-09-01T00:00:00.000Z",
    branch: null,
    prUrl: null,
    responsibleName: null,
    startDate: null,
    dueDate: null,
    complexity: null,
    ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("devBoardService.fetchTicketPage", () => {
  it("maps branch, PR, and planning fields and attaches comment counts", async () => {
    const row = {
      ...ticketRow,
      start_date: "2026-09-10T00:00:00.000Z",
      due_date: "2026-09-20T00:00:00.000Z",
      complexity: "high",
    };
    const tickets = createQueryMock({ data: [row], error: null, count: 1 });
    const comments = createQueryMock({
      data: [{ ticket_id: "ticket-1" }, { ticket_id: "ticket-1" }],
      error: null,
    });
    routeTables(tickets, comments);

    const page = await devBoardService.fetchTicketPage("project-1", "todo", null);

    expect(page.tickets).toEqual([
      expect.objectContaining({
        id: "ticket-1",
        branch: "dev/handoff",
        prUrl: "https://github.com/acme/forge/pull/17",
        responsibleName: "Ada Lovelace",
        startDate: "2026-09-10T00:00:00.000Z",
        dueDate: "2026-09-20T00:00:00.000Z",
        complexity: "high",
        commentCount: 2,
      }),
    ]);
    expect(comments.in).toHaveBeenCalledWith("ticket_id", ["ticket-1"]);
    expect(tickets.select).toHaveBeenCalledWith(TICKET_COLUMNS, { count: "exact" });
    expect(tickets.order).toHaveBeenNthCalledWith(1, "position", { ascending: false });
    expect(tickets.order).toHaveBeenNthCalledWith(2, "created_at", { ascending: false });
    expect(tickets.order).toHaveBeenNthCalledWith(3, "id", { ascending: false });
    expect(tickets.range).toHaveBeenCalledWith(0, 24);
    expect(page.nextCursor).toBeNull();
    expect(page.total).toBe(1);
  });

  it("maps migrated legacy tickets with no responsible name as null", async () => {
    const tickets = createQueryMock({
      data: [{ ...ticketRow, responsible_name: null }],
      error: null,
      count: 1,
    });
    const comments = createQueryMock({ data: [], error: null });
    routeTables(tickets, comments);

    const page = await devBoardService.fetchTicketPage("project-1", "todo", null);

    expect(page.tickets[0]?.responsibleName).toBeNull();
  });

  it("skips the comment count query on an empty page", async () => {
    const tickets = createQueryMock({ data: [], error: null, count: 0 });
    const comments = createQueryMock({ data: [], error: null });
    routeTables(tickets, comments);

    const page = await devBoardService.fetchTicketPage("project-1", "todo", null);

    expect(page.tickets).toEqual([]);
    expect(comments.in).not.toHaveBeenCalled();
  });
});

describe("devBoardService.fetchBoardPages", () => {
  it("fetches every column in COLUMNS order", async () => {
    const tickets = createQueryMock({ data: [ticketRow], error: null, count: 1 });
    const comments = createQueryMock({
      data: [{ ticket_id: "ticket-1" }],
      error: null,
    });
    routeTables(tickets, comments);

    const pages = await devBoardService.fetchBoardPages("project-1");

    expect(pages.map((page) => page.column)).toEqual([...COLUMNS]);
    expect(pages.every((page) => page.tickets.length === 1 && page.total === 1)).toBe(true);
    expect(tickets.eq).toHaveBeenCalledWith("column_id", "validation");
  });
});

describe("devBoardService comments", () => {
  it("lists comments in ascending order after checking the ticket", async () => {
    const tickets = createQueryMock({ data: ticketRow, error: null });
    const comments = createQueryMock({ data: [commentRow], error: null });
    routeTables(tickets, comments);

    const result = await devBoardService.listComments("ticket-1");

    expect(tickets.maybeSingle).toHaveBeenCalled();
    expect(comments.eq).toHaveBeenCalledWith("ticket_id", "ticket-1");
    expect(comments.order).toHaveBeenCalledWith("created_at", { ascending: true });
    expect(result).toEqual([
      {
        id: "comment-1",
        ticketId: "ticket-1",
        author: "user",
        body: "Handoff notes",
        createdAt: "2026-09-02T00:00:00.000Z",
      },
    ]);
  });

  it("fails when the ticket does not exist", async () => {
    const tickets = createQueryMock({ data: null, error: null });
    routeTables(tickets);

    await expect(devBoardService.listComments("missing")).rejects.toThrow("Ticket not found.");
  });

  it("creates a comment with the user author", async () => {
    const comments = createQueryMock({ data: commentRow, error: null });
    database.from.mockReturnValue(comments);

    const result = await devBoardService.createComment("ticket-1", "Handoff notes");

    expect(comments.insert).toHaveBeenCalledWith([
      { ticket_id: "ticket-1", body: "Handoff notes", author: "user" },
    ]);
    expect(result.author).toBe("user");
  });
});

describe("devBoardService responsible name and planning fields", () => {
  it("sends responsibility and planning fields on create, and responsibility on update", async () => {
    database.rpc.mockResolvedValue({ data: ticketRow, error: null });

    await devBoardService.createTicket({
      projectId: "project-1",
      title: "Ship CLI tickets",
      description: "",
      priority: "med",
      responsibleName: "Ada Lovelace",
      startDate: "2026-09-10T00:00:00.000Z",
      dueDate: "2026-09-20T00:00:00.000Z",
      complexity: "high",
    });
    expect(database.rpc).toHaveBeenCalledWith(
      "create_dev_board_ticket",
      expect.objectContaining({
        p_responsible_name: "Ada Lovelace",
        p_start_date: "2026-09-10T00:00:00.000Z",
        p_due_date: "2026-09-20T00:00:00.000Z",
        p_complexity: "high",
      }),
    );

    const tickets = createQueryMock({ data: ticketRow, error: null });
    database.from.mockReturnValue(tickets);
    await devBoardService.updateTicket(ticket({ responsibleName: "Grace Hopper" }));
    expect(database.rpc).toHaveBeenLastCalledWith(
      "update_dev_board_ticket",
      expect.objectContaining({ p_responsible_name: "Grace Hopper" }),
    );
  });
});

describe("devBoardService.updateTicket planning fields", () => {
  it("preserves existing planning fields when an update omits them", async () => {
    const previous = {
      ...ticketRow,
      start_date: "2026-09-10T00:00:00.000Z",
      due_date: "2026-09-20T00:00:00.000Z",
      complexity: "medium",
    };
    const tickets = createQueryMock({ data: previous, error: null });
    database.from.mockReturnValue(tickets);
    database.rpc.mockResolvedValue({ data: previous, error: null });

    const input: TicketInput = { ...ticket() };
    delete input.startDate;
    delete input.dueDate;
    delete input.complexity;
    await devBoardService.updateTicket(input);

    const [, params] = database.rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(params).not.toHaveProperty("p_start_date");
    expect(params).not.toHaveProperty("p_due_date");
    expect(params).not.toHaveProperty("p_complexity");
    expect(params).not.toHaveProperty("p_clear_start_date");
    expect(params).not.toHaveProperty("p_clear_due_date");
    expect(params).not.toHaveProperty("p_clear_complexity");
  });

  it("sends explicit clear flags when planning fields are cleared", async () => {
    const previous = {
      ...ticketRow,
      start_date: "2026-09-10T00:00:00.000Z",
      due_date: "2026-09-20T00:00:00.000Z",
      complexity: "medium",
    };
    const tickets = createQueryMock({ data: previous, error: null });
    database.from.mockReturnValue(tickets);
    database.rpc.mockResolvedValue({
      data: { ...previous, start_date: null, due_date: null, complexity: null },
      error: null,
    });

    await devBoardService.updateTicket(
      ticket({ startDate: null, dueDate: null, complexity: null }),
    );

    expect(database.rpc).toHaveBeenCalledWith(
      "update_dev_board_ticket",
      expect.objectContaining({
        p_clear_start_date: true,
        p_clear_due_date: true,
        p_clear_complexity: true,
      }),
    );
  });

  it("rejects an invalid merged date range before updating", async () => {
    const tickets = createQueryMock({ data: ticketRow, error: null });
    database.from.mockReturnValue(tickets);

    await expect(
      devBoardService.updateTicket(
        ticket({ startDate: "2026-09-20T00:00:00.000Z", dueDate: "2026-09-10T00:00:00.000Z" }),
      ),
    ).rejects.toThrow("Start Date must be on or before Due Date.");
    expect(database.rpc).not.toHaveBeenCalled();
  });
});

describe("devBoardService.updateTicket handoff", () => {
  it("clears handoff fields with empty strings when null", async () => {
    const tickets = createQueryMock({ data: ticketRow, error: null });
    database.from.mockReturnValue(tickets);
    database.rpc.mockResolvedValue({ data: ticketRow, error: null });

    await devBoardService.updateTicket(ticket({ branch: null, prUrl: null }));

    expect(database.rpc).toHaveBeenCalledWith(
      "update_dev_board_ticket",
      expect.objectContaining({
        p_ticket_id: "ticket-1",
        p_branch: "",
        p_pr_url: "",
        p_responsible_name: "",
      }),
    );
  });

  it("sends handoff fields on a move in one RPC", async () => {
    const tickets = createQueryMock({ data: ticketRow, error: null });
    database.from.mockReturnValue(tickets);
    database.rpc.mockResolvedValue({
      data: { ...ticketRow, column_id: "review" },
      error: null,
    });

    await devBoardService.updateTicket(
      ticket({
        column: "review",
        branch: "dev/handoff",
        prUrl: "https://github.com/acme/forge/pull/17",
      }),
    );

    expect(database.rpc).toHaveBeenCalledWith(
      "move_dev_board_ticket",
      expect.objectContaining({
        p_column_id: "review",
        p_branch: "dev/handoff",
        p_pr_url: "https://github.com/acme/forge/pull/17",
      }),
    );
  });
});

describe("devBoardService.moveTicket", () => {
  it("moves a ticket to the top of a column when no slot is provided", async () => {
    database.rpc.mockResolvedValue({
      data: { ...ticketRow, column_id: "validation", position: 2048 },
      error: null,
    });

    const moved = await devBoardService.moveTicket({
      ticketId: "ticket-1",
      column: "validation",
    });

    expect(database.rpc).toHaveBeenCalledWith("move_dev_board_ticket", {
      p_ticket_id: "ticket-1",
      p_column_id: "validation",
    });
    expect(moved).toMatchObject({ column: "validation", position: 2048 });
  });

  it("forwards explicit neighbor ids when reordering or dropping in a slot", async () => {
    database.rpc.mockResolvedValue({
      data: { ...ticketRow, column_id: "validation", position: 1536 },
      error: null,
    });

    await devBoardService.moveTicket({
      ticketId: "ticket-1",
      column: "validation",
      aboveTicketId: "ticket-above",
      belowTicketId: "ticket-below",
    });

    expect(database.rpc).toHaveBeenCalledWith("move_dev_board_ticket", {
      p_ticket_id: "ticket-1",
      p_column_id: "validation",
      p_above_ticket_id: "ticket-above",
      p_below_ticket_id: "ticket-below",
    });
  });

  it("surfaces RPC errors on move", async () => {
    database.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });

    await expect(
      devBoardService.moveTicket({ ticketId: "ticket-1", column: "validation" }),
    ).rejects.toThrow("boom");
  });
});

describe("devBoardService.adjustTicketTime", () => {
  it("sends the stop_at payload with a null duration", async () => {
    database.rpc.mockResolvedValue({ data: ticketRow, error: null });

    const result = await devBoardService.adjustTicketTime({
      ticketId: "ticket-1",
      action: "stop_at",
      endedAt: "2026-09-12T20:00:00.000Z",
    });

    expect(database.rpc).toHaveBeenCalledWith("adjust_dev_board_ticket_time", {
      p_ticket_id: "ticket-1",
      p_action: "stop_at",
      p_ended_at: "2026-09-12T20:00:00.000Z",
      p_duration_ms: null,
    });
    expect(result.id).toBe("ticket-1");
  });

  it("sends duration payloads with a null end time", async () => {
    database.rpc.mockResolvedValue({ data: ticketRow, error: null });

    await devBoardService.adjustTicketTime({
      ticketId: "ticket-1",
      action: "set_last_duration",
      durationMs: 3_600_000,
    });
    await devBoardService.adjustTicketTime({ ticketId: "ticket-1", action: "delete_last" });
    await devBoardService.adjustTicketTime({
      ticketId: "ticket-1",
      action: "set_total",
      durationMs: 0,
    });

    expect(database.rpc).toHaveBeenNthCalledWith(1, "adjust_dev_board_ticket_time", {
      p_ticket_id: "ticket-1",
      p_action: "set_last_duration",
      p_ended_at: null,
      p_duration_ms: 3_600_000,
    });
    expect(database.rpc).toHaveBeenNthCalledWith(2, "adjust_dev_board_ticket_time", {
      p_ticket_id: "ticket-1",
      p_action: "delete_last",
      p_ended_at: null,
      p_duration_ms: null,
    });
    expect(database.rpc).toHaveBeenNthCalledWith(3, "adjust_dev_board_ticket_time", {
      p_ticket_id: "ticket-1",
      p_action: "set_total",
      p_ended_at: null,
      p_duration_ms: 0,
    });
  });

  it("surfaces RPC failures", async () => {
    database.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });

    await expect(
      devBoardService.adjustTicketTime({ ticketId: "ticket-1", action: "delete_last" }),
    ).rejects.toThrow("boom");
  });

  it("sends add_entry, update_entry, and delete_entry payloads including p_entry_id", async () => {
    database.rpc.mockResolvedValue({ data: ticketRow, error: null });

    await devBoardService.adjustTicketTime({
      ticketId: "ticket-1",
      action: "add_entry",
      durationMs: 2_700_000,
    });
    await devBoardService.adjustTicketTime({
      ticketId: "ticket-1",
      action: "add_entry",
      durationMs: 3_600_000,
      endedAt: "2026-12-13T23:59:59.000Z",
    });
    await devBoardService.adjustTicketTime({
      ticketId: "ticket-1",
      action: "update_entry",
      entryId: "entry-2",
      durationMs: 5_400_000,
    });
    await devBoardService.adjustTicketTime({
      ticketId: "ticket-1",
      action: "delete_entry",
      entryId: "entry-2",
    });

    expect(database.rpc).toHaveBeenNthCalledWith(1, "adjust_dev_board_ticket_time", {
      p_ticket_id: "ticket-1",
      p_action: "add_entry",
      p_ended_at: null,
      p_duration_ms: 2_700_000,
    });
    expect(database.rpc).toHaveBeenNthCalledWith(2, "adjust_dev_board_ticket_time", {
      p_ticket_id: "ticket-1",
      p_action: "add_entry",
      p_ended_at: "2026-12-13T23:59:59.000Z",
      p_duration_ms: 3_600_000,
    });
    expect(database.rpc).toHaveBeenNthCalledWith(3, "adjust_dev_board_ticket_time", {
      p_ticket_id: "ticket-1",
      p_action: "update_entry",
      p_ended_at: null,
      p_duration_ms: 5_400_000,
      p_entry_id: "entry-2",
    });
    expect(database.rpc).toHaveBeenNthCalledWith(4, "adjust_dev_board_ticket_time", {
      p_ticket_id: "ticket-1",
      p_action: "delete_entry",
      p_ended_at: null,
      p_duration_ms: null,
      p_entry_id: "entry-2",
    });
  });
});

describe("devBoardService.listTimeEntries", () => {
  it("returns entries ordered newest first with a 200-row limit", async () => {
    const entries = createQueryMock({
      data: [
        {
          id: "entry-2",
          ticket_id: "ticket-1",
          started_at: "2026-12-14T10:00:00.000Z",
          ended_at: "2026-12-14T10:45:00.000Z",
          duration_ms: 2_700_000,
        },
      ],
      error: null,
    });
    database.from.mockReturnValue(entries);

    const result = await devBoardService.listTimeEntries("ticket-1");

    expect(entries.eq).toHaveBeenCalledWith("ticket_id", "ticket-1");
    expect(entries.order).toHaveBeenNthCalledWith(1, "started_at", { ascending: false });
    expect(entries.order).toHaveBeenNthCalledWith(2, "id", { ascending: false });
    expect(entries.limit).toHaveBeenCalledWith(200);
    expect(result).toEqual([
      {
        id: "entry-2",
        ticketId: "ticket-1",
        startedAt: "2026-12-14T10:00:00.000Z",
        endedAt: "2026-12-14T10:45:00.000Z",
        durationMs: 2_700_000,
      },
    ]);
  });

  it("surfaces query failures", async () => {
    const entries = createQueryMock({ data: null, error: { message: "boom" } });
    database.from.mockReturnValue(entries);

    await expect(devBoardService.listTimeEntries("ticket-1")).rejects.toThrow("boom");
  });
});

describe("devBoardService.lastTimeEntry", () => {
  const entryRow = {
    id: "entry-1",
    ticket_id: "ticket-1",
    started_at: "2026-09-12T10:00:00.000Z",
    ended_at: "2026-09-12T11:00:00.000Z",
    duration_ms: 3_600_000,
  };

  it("returns the most recent entry mapped to camelCase", async () => {
    const entries = createQueryMock({ data: entryRow, error: null });
    database.from.mockReturnValue(entries);

    const result = await devBoardService.lastTimeEntry("ticket-1");

    expect(entries.eq).toHaveBeenCalledWith("ticket_id", "ticket-1");
    expect(entries.order).toHaveBeenCalledWith("started_at", { ascending: false });
    expect(entries.limit).toHaveBeenCalledWith(1);
    expect(result).toEqual({
      id: "entry-1",
      ticketId: "ticket-1",
      startedAt: "2026-09-12T10:00:00.000Z",
      endedAt: "2026-09-12T11:00:00.000Z",
      durationMs: 3_600_000,
    });
  });

  it("returns null when the ticket has no entries", async () => {
    const entries = createQueryMock({ data: null, error: null });
    database.from.mockReturnValue(entries);

    await expect(devBoardService.lastTimeEntry("ticket-1")).resolves.toBeNull();
  });

  it("surfaces query failures", async () => {
    const entries = createQueryMock({ data: null, error: { message: "boom" } });
    database.from.mockReturnValue(entries);

    await expect(devBoardService.lastTimeEntry("ticket-1")).rejects.toThrow("boom");
  });
});
