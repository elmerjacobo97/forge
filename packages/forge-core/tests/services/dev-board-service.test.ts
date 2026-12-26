import { describe, expect, it } from "vitest";
import { createDevBoardService } from "../../src/dev-board-service.js";
import { createDevBoardMockClient, type DevBoardMockCall } from "../helpers/supabase-client.js";

type Overrides = Record<string, unknown>;

function ticketRow(overrides: Overrides = {}) {
  return {
    id: "ticket-1",
    project_id: "project-1",
    title: "Ticket",
    description: "",
    column_id: "todo",
    position: 0,
    priority: "med",
    created_at: "2026-09-01T00:00:00.000Z",
    timer_started_at: null,
    total_elapsed_ms: 0,
    is_paused: false,
    last_moved_at: "2026-09-01T00:00:00.000Z",
    branch: null,
    pr_url: null,
    responsible_name: null,
    start_date: null,
    due_date: null,
    complexity: null,
    ...overrides,
  };
}

function commentRow(overrides: Overrides = {}) {
  return {
    id: "comment-1",
    ticket_id: "ticket-1",
    author: "user",
    body: "Handoff",
    created_at: "2026-09-01T00:00:00.000Z",
    ...overrides,
  };
}

function hasCall(calls: DevBoardMockCall[], table: string, method: string, args: unknown[]) {
  return calls.some(
    (call) =>
      call.table === table &&
      call.method === method &&
      JSON.stringify(call.args) === JSON.stringify(args),
  );
}

const projects = [
  { id: "project-1", name: "Forge" },
  { id: "project-2", name: "Other" },
];

describe("devBoardService.next", () => {
  it("ranks candidates by priority and breaks ties by newest created_at", async () => {
    const { client, calls } = createDevBoardMockClient({
      projects,
      tickets: [
        ticketRow({ id: "low", priority: "low", created_at: "2026-09-05T00:00:00.000Z" }),
        ticketRow({ id: "med-old", priority: "med", created_at: "2026-09-01T00:00:00.000Z" }),
        ticketRow({ id: "med-new", priority: "med", created_at: "2026-09-03T00:00:00.000Z" }),
        ticketRow({ id: "high-old", priority: "high", created_at: "2026-09-02T00:00:00.000Z" }),
        ticketRow({ id: "high-new", priority: "high", created_at: "2026-09-04T00:00:00.000Z" }),
      ],
    });

    const context = await createDevBoardService({ client }).next();

    expect(context.ticket?.id).toBe("high-new");
    expect(context.project).toEqual({ id: "project-1", name: "Forge" });
    expect(hasCall(calls, "dev_board_tickets", "order", ["position", { ascending: false }])).toBe(
      true,
    );
    expect(hasCall(calls, "dev_board_tickets", "order", ["created_at", { ascending: false }])).toBe(
      true,
    );
    expect(hasCall(calls, "dev_board_tickets", "order", ["id", { ascending: false }])).toBe(true);
  });

  it("only considers todo tickets as candidates", async () => {
    const { client } = createDevBoardMockClient({
      projects,
      tickets: [
        ticketRow({
          id: "review",
          column_id: "review",
          priority: "high",
          position: 99,
        }),
        ticketRow({
          id: "in-progress",
          column_id: "in_progress",
          priority: "high",
          position: 98,
        }),
        ticketRow({ id: "todo", priority: "low", position: 1 }),
      ],
    });

    const context = await createDevBoardService({ client }).next();

    expect(context.ticket?.id).toBe("todo");
  });

  it("returns an empty context when there is no todo ticket", async () => {
    const { client } = createDevBoardMockClient({
      projects,
      tickets: [
        ticketRow({
          id: "in-progress",
          column_id: "in_progress",
          priority: "high",
          position: 5,
        }),
      ],
    });

    const context = await createDevBoardService({ client }).next();

    expect(context).toEqual({
      ticket: null,
      project: null,
      comments: [],
      inProgress: [
        {
          ticket: expect.objectContaining({ id: "in-progress" }),
          project: { id: "project-1", name: "Forge" },
        },
      ],
    });
  });

  it("filters candidates and inProgress by project id", async () => {
    const { client, calls } = createDevBoardMockClient({
      projects,
      tickets: [
        ticketRow({
          id: "other-todo",
          project_id: "project-2",
          priority: "high",
          position: 99,
        }),
        ticketRow({
          id: "project-todo",
          project_id: "project-1",
          priority: "low",
          position: 1,
        }),
        ticketRow({
          id: "project-in-progress",
          project_id: "project-1",
          column_id: "in_progress",
        }),
        ticketRow({
          id: "other-in-progress",
          project_id: "project-2",
          column_id: "in_progress",
        }),
      ],
    });

    const context = await createDevBoardService({ client }).next({
      projectId: "project-1",
    });

    expect(context.ticket?.id).toBe("project-todo");
    expect(context.inProgress.map((entry) => entry.ticket.id)).toEqual(["project-in-progress"]);
    expect(hasCall(calls, "dev_board_tickets", "eq", ["project_id", "project-1"])).toBe(true);
    expect(hasCall(calls, "dev_board_projects", "eq", ["id", "project-1"])).toBe(true);
  });

  it("includes the chosen ticket comments in ascending order", async () => {
    const { client, calls } = createDevBoardMockClient({
      projects,
      tickets: [ticketRow({ id: "ticket-9", priority: "high", position: 3 })],
      comments: [
        commentRow({ id: "comment-1", ticket_id: "ticket-9", author: "user" }),
        commentRow({
          id: "comment-2",
          ticket_id: "ticket-9",
          author: "agent",
          body: "Moving to review",
          created_at: "2026-09-02T00:00:00.000Z",
        }),
        commentRow({ id: "comment-other", ticket_id: "ticket-1" }),
      ],
    });

    const context = await createDevBoardService({ client }).next();

    expect(context.comments).toEqual([
      expect.objectContaining({ id: "comment-1", author: "user" }),
      expect.objectContaining({ id: "comment-2", author: "agent" }),
    ]);
    expect(hasCall(calls, "dev_board_ticket_comments", "eq", ["ticket_id", "ticket-9"])).toBe(true);
    expect(
      hasCall(calls, "dev_board_ticket_comments", "order", ["created_at", { ascending: true }]),
    ).toBe(true);
  });

  it("resolves project names for inProgress entries across projects", async () => {
    const { client } = createDevBoardMockClient({
      projects,
      tickets: [
        ticketRow({ id: "todo", project_id: "project-2" }),
        ticketRow({
          id: "in-progress-1",
          project_id: "project-1",
          column_id: "in_progress",
        }),
        ticketRow({
          id: "in-progress-2",
          project_id: "project-2",
          column_id: "in_progress",
        }),
      ],
    });

    const context = await createDevBoardService({ client }).next();

    expect(context.project).toEqual({ id: "project-2", name: "Other" });
    expect(context.inProgress).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ticket: expect.objectContaining({ id: "in-progress-1" }),
          project: { id: "project-1", name: "Forge" },
        }),
        expect.objectContaining({
          ticket: expect.objectContaining({ id: "in-progress-2" }),
          project: { id: "project-2", name: "Other" },
        }),
      ]),
    );
  });

  it("includes validation tickets in the inProgress warning", async () => {
    const { client } = createDevBoardMockClient({
      projects,
      tickets: [
        ticketRow({ id: "todo-1", project_id: "project-1" }),
        ticketRow({
          id: "validating",
          project_id: "project-1",
          column_id: "validation",
        }),
      ],
    });

    const context = await createDevBoardService({ client }).next({
      projectId: "project-1",
    });

    expect(context.ticket?.id).toBe("todo-1");
    expect(context.inProgress.map((entry) => entry.ticket.id)).toEqual(["validating"]);
  });
});

describe("devBoardService comments", () => {
  it("lists comments in ascending order", async () => {
    const { client, calls } = createDevBoardMockClient({
      comments: [commentRow()],
    });

    const comments = await createDevBoardService({ client }).listComments("ticket-1");

    expect(comments).toEqual([
      {
        id: "comment-1",
        ticketId: "ticket-1",
        author: "user",
        body: "Handoff",
        createdAt: "2026-09-01T00:00:00.000Z",
      },
    ]);
    expect(hasCall(calls, "dev_board_ticket_comments", "eq", ["ticket_id", "ticket-1"])).toBe(true);
    expect(
      hasCall(calls, "dev_board_ticket_comments", "order", ["created_at", { ascending: true }]),
    ).toBe(true);
  });

  it("creates a comment after checking the ticket exists", async () => {
    const { client, calls } = createDevBoardMockClient({
      tickets: [ticketRow({ id: "ticket-1" })],
    });

    const comment = await createDevBoardService({ client }).addComment(
      "ticket-1",
      "Moved to review",
      "agent",
    );

    expect(comment).toEqual({
      id: "inserted-1",
      ticketId: "ticket-1",
      author: "agent",
      body: "Moved to review",
      createdAt: "2026-09-01T00:00:00.000Z",
    });
    expect(hasCall(calls, "dev_board_tickets", "maybeSingle", [])).toBe(true);
    const insert = calls.find(
      (call) => call.table === "dev_board_ticket_comments" && call.method === "insert",
    );
    expect(insert?.args[0]).toEqual([
      { ticket_id: "ticket-1", body: "Moved to review", author: "agent" },
    ]);
  });

  it("fails when the ticket does not exist", async () => {
    const { client } = createDevBoardMockClient({ tickets: [] });

    await expect(
      createDevBoardService({ client }).addComment("missing", "hello", "user"),
    ).rejects.toThrow("Ticket not found.");
  });
});

describe("devBoardService responsible name", () => {
  it("maps and sends responsibleName when creating tickets", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({ data: ticketRow({ responsible_name: "Ada" }), error: null }),
    });

    const ticket = await createDevBoardService({ client }).create({
      projectId: "project-1",
      title: "Ticket",
      description: "",
      priority: "med",
      column: "backlog",
      responsibleName: "Ada",
    });

    expect(ticket.responsibleName).toBe("Ada");
    expect(rpcCalls[0].params).toMatchObject({ p_responsible_name: "Ada" });
  });

  it("omits responsibility when not provided and clears it explicitly", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      tickets: [ticketRow({ id: "ticket-1", responsible_name: "Ada" })],
      rpc: () => ({ data: ticketRow({ id: "ticket-1" }), error: null }),
    });
    const service = createDevBoardService({ client });

    await service.update("ticket-1", { title: "Renamed" });
    expect("p_responsible_name" in rpcCalls[0].params).toBe(false);

    await service.update("ticket-1", { clearResponsible: true });
    expect(rpcCalls[1].params.p_responsible_name).toBe("");
  });
});

describe("devBoardService planning fields", () => {
  it("reads planning fields from ticket rows", async () => {
    const startDate = "2026-09-28T21:29:00+00:00";
    const dueDate = "2026-09-29T03:29:00+00:00";
    const { client, calls } = createDevBoardMockClient({
      tickets: [ticketRow({ start_date: startDate, due_date: dueDate, complexity: "high" })],
    });

    const ticket = await createDevBoardService({ client }).get("ticket-1");

    expect(ticket).toMatchObject({ startDate, dueDate, complexity: "high" });
    expect(
      calls.some(
        (call) =>
          call.method === "select" &&
          typeof call.args[0] === "string" &&
          call.args[0].includes("start_date,due_date,complexity"),
      ),
    ).toBe(true);
  });

  it("sends optional planning fields on create and omits them for older callers", async () => {
    const startDate = "2026-09-28T21:29:00-06:00";
    const dueDate = "2026-09-29T03:29:00Z";
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({
        data: ticketRow({ start_date: startDate, due_date: dueDate, complexity: "high" }),
        error: null,
      }),
    });
    const service = createDevBoardService({ client });

    const ticket = await service.create({
      projectId: "project-1",
      title: "Ticket",
      description: "",
      priority: "med",
      column: "todo",
      startDate,
      dueDate,
      complexity: "high",
    });

    expect(ticket).toMatchObject({ startDate, dueDate, complexity: "high" });
    expect(rpcCalls[0].params).toMatchObject({
      p_start_date: startDate,
      p_due_date: dueDate,
      p_complexity: "high",
    });

    await service.create({
      projectId: "project-1",
      title: "Legacy caller",
      description: "",
      priority: "med",
      column: "todo",
    });
    expect("p_start_date" in rpcCalls[1].params).toBe(false);
    expect("p_due_date" in rpcCalls[1].params).toBe(false);
    expect("p_complexity" in rpcCalls[1].params).toBe(false);
  });

  it("preserves omitted planning fields and sends explicit clear flags on update", async () => {
    const startDate = "2026-09-28T21:29:00+00:00";
    const dueDate = "2026-09-29T03:29:00+00:00";
    const { client, rpcCalls } = createDevBoardMockClient({
      tickets: [ticketRow({ start_date: startDate, due_date: dueDate, complexity: "medium" })],
      rpc: () => ({ data: ticketRow({ id: "ticket-1" }), error: null }),
    });
    const service = createDevBoardService({ client });

    await service.update("ticket-1", { title: "Rename without touching planning" });
    for (const field of [
      "p_start_date",
      "p_due_date",
      "p_complexity",
      "p_clear_start_date",
      "p_clear_due_date",
      "p_clear_complexity",
    ]) {
      expect(field in rpcCalls[0].params).toBe(false);
    }

    await service.update("ticket-1", {
      clearStartDate: true,
      clearDueDate: true,
      clearComplexity: true,
    });
    expect(rpcCalls[1].params).toMatchObject({
      p_clear_start_date: true,
      p_clear_due_date: true,
      p_clear_complexity: true,
    });
    expect("p_start_date" in rpcCalls[1].params).toBe(false);
    expect("p_due_date" in rpcCalls[1].params).toBe(false);
    expect("p_complexity" in rpcCalls[1].params).toBe(false);
  });

  it("rejects an update that would put start after the existing due date", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      tickets: [
        ticketRow({
          start_date: "2026-09-28T21:29:00+00:00",
          due_date: "2026-09-29T03:29:00+00:00",
        }),
      ],
    });

    await expect(
      createDevBoardService({ client }).update("ticket-1", {
        startDate: "2026-09-29T04:00:00Z",
      }),
    ).rejects.toThrow("Start date must be on or before due date.");
    expect(rpcCalls).toHaveLength(0);
  });
});

describe("devBoardService handoff", () => {
  it("passes branch and prUrl to the update RPC", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      tickets: [ticketRow({ id: "ticket-1" })],
      rpc: () => ({
        data: ticketRow({
          id: "ticket-1",
          branch: "dev/handoff",
          pr_url: "https://github.com/acme/forge/pull/17",
        }),
        error: null,
      }),
    });

    const ticket = await createDevBoardService({ client }).update("ticket-1", {
      branch: "dev/handoff",
      prUrl: "https://github.com/acme/forge/pull/17",
    });

    expect(ticket.branch).toBe("dev/handoff");
    expect(rpcCalls[0].name).toBe("update_dev_board_ticket");
    expect(rpcCalls[0].params).toMatchObject({
      p_ticket_id: "ticket-1",
      p_branch: "dev/handoff",
      p_pr_url: "https://github.com/acme/forge/pull/17",
    });
  });

  it("translates clear flags to empty strings", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      tickets: [ticketRow({ id: "ticket-1", branch: "old", pr_url: "https://x/pr/1" })],
      rpc: () => ({ data: ticketRow({ id: "ticket-1" }), error: null }),
    });

    await createDevBoardService({ client }).update("ticket-1", {
      clearBranch: true,
      clearPrUrl: true,
    });

    expect(rpcCalls[0].params).toMatchObject({ p_branch: "", p_pr_url: "" });
  });

  it("omits handoff params when they are not provided", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      tickets: [ticketRow({ id: "ticket-1" })],
      rpc: () => ({ data: ticketRow({ id: "ticket-1" }), error: null }),
    });

    await createDevBoardService({ client }).update("ticket-1", {
      title: "Renamed",
    });

    expect("p_branch" in rpcCalls[0].params).toBe(false);
    expect("p_pr_url" in rpcCalls[0].params).toBe(false);
  });

  it("sends the handoff in a single move RPC", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({
        data: ticketRow({
          id: "ticket-1",
          column_id: "review",
          branch: "dev/handoff",
          pr_url: "https://github.com/acme/forge/pull/17",
        }),
        error: null,
      }),
    });

    await createDevBoardService({ client }).move({
      id: "ticket-1",
      column: "review",
      branch: "dev/handoff",
      prUrl: "https://github.com/acme/forge/pull/17",
    });

    expect(rpcCalls).toHaveLength(1);
    expect(rpcCalls[0].name).toBe("move_dev_board_ticket");
    expect(rpcCalls[0].params).toMatchObject({
      p_ticket_id: "ticket-1",
      p_column_id: "review",
      p_branch: "dev/handoff",
      p_pr_url: "https://github.com/acme/forge/pull/17",
    });
  });
});

describe("adjustTime", () => {
  it("sends set_last_duration with the duration and a null end time", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({ data: ticketRow({ id: "ticket-1" }), error: null }),
    });

    const ticket = await createDevBoardService({ client }).adjustTime({
      id: "ticket-1",
      set: 3_600_000,
    });

    expect(rpcCalls).toHaveLength(1);
    expect(rpcCalls[0].name).toBe("adjust_dev_board_ticket_time");
    expect(rpcCalls[0].params).toEqual({
      p_ticket_id: "ticket-1",
      p_action: "set_last_duration",
      p_ended_at: null,
      p_duration_ms: 3_600_000,
    });
    expect(ticket.id).toBe("ticket-1");
  });

  it("sends set_total with the duration and a null end time", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({ data: ticketRow({ id: "ticket-1" }), error: null }),
    });

    await createDevBoardService({ client }).adjustTime({ id: "ticket-1", setTotal: 1_200_000 });

    expect(rpcCalls).toHaveLength(1);
    expect(rpcCalls[0].name).toBe("adjust_dev_board_ticket_time");
    expect(rpcCalls[0].params).toEqual({
      p_ticket_id: "ticket-1",
      p_action: "set_total",
      p_ended_at: null,
      p_duration_ms: 1_200_000,
    });
  });

  it("sends delete_last with a null payload", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({ data: ticketRow({ id: "ticket-1" }), error: null }),
    });

    await createDevBoardService({ client }).adjustTime({ id: "ticket-1", removeLast: true });

    expect(rpcCalls[0].params).toEqual({
      p_ticket_id: "ticket-1",
      p_action: "delete_last",
      p_ended_at: null,
      p_duration_ms: null,
    });
  });

  it("sends stop_at with the end time and a null duration", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({ data: ticketRow({ id: "ticket-1", is_paused: true }), error: null }),
    });

    await createDevBoardService({ client }).adjustTime({
      id: "ticket-1",
      stopAt: "2026-09-12T20:00:00.000Z",
    });

    expect(rpcCalls[0].params).toEqual({
      p_ticket_id: "ticket-1",
      p_action: "stop_at",
      p_ended_at: "2026-09-12T20:00:00.000Z",
      p_duration_ms: null,
    });
  });

  it("surfaces RPC failures", async () => {
    const { client } = createDevBoardMockClient({
      rpc: () => ({ data: null, error: { message: "Ticket has no time entries" } }),
    });

    await expect(
      createDevBoardService({ client }).adjustTime({ id: "ticket-1", removeLast: true }),
    ).rejects.toThrow("Ticket has no time entries");
  });

  it("sends add_entry with duration and optional endedAt", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({
        data: ticketRow({ id: "ticket-1", total_elapsed_ms: 2_700_000 }),
        error: null,
      }),
    });
    const service = createDevBoardService({ client });

    await service.adjustTime({ id: "ticket-1", add: 2_700_000 });
    expect(rpcCalls[0].params).toEqual({
      p_ticket_id: "ticket-1",
      p_action: "add_entry",
      p_ended_at: null,
      p_duration_ms: 2_700_000,
    });

    await service.adjustTime({
      id: "ticket-1",
      add: 3_600_000,
      endedAt: "2026-12-13T23:59:59.000Z",
    });
    expect(rpcCalls[1].params).toEqual({
      p_ticket_id: "ticket-1",
      p_action: "add_entry",
      p_ended_at: "2026-12-13T23:59:59.000Z",
      p_duration_ms: 3_600_000,
    });
  });

  it("sends update_entry and delete_entry with p_entry_id", async () => {
    const { client, rpcCalls } = createDevBoardMockClient({
      rpc: () => ({ data: ticketRow({ id: "ticket-1" }), error: null }),
    });
    const service = createDevBoardService({ client });

    await service.adjustTime({
      id: "ticket-1",
      updateEntry: { entryId: "entry-2", durationMs: 5_400_000 },
    });
    expect(rpcCalls[0].params).toEqual({
      p_ticket_id: "ticket-1",
      p_action: "update_entry",
      p_ended_at: null,
      p_duration_ms: 5_400_000,
      p_entry_id: "entry-2",
    });

    await service.adjustTime({ id: "ticket-1", deleteEntry: "entry-2" });
    expect(rpcCalls[1].params).toEqual({
      p_ticket_id: "ticket-1",
      p_action: "delete_entry",
      p_ended_at: null,
      p_duration_ms: null,
      p_entry_id: "entry-2",
    });
  });
});

describe("listTimeEntries", () => {
  it("lists ticket time entries ordered newest first with a 200-row limit", async () => {
    const { client, calls } = createDevBoardMockClient({
      timeEntries: [
        {
          id: "entry-2",
          ticket_id: "ticket-1",
          started_at: "2026-12-14T10:00:00.000Z",
          ended_at: "2026-12-14T10:45:00.000Z",
          duration_ms: 2_700_000,
        },
        {
          id: "entry-1",
          ticket_id: "ticket-1",
          started_at: "2026-12-13T09:00:00.000Z",
          ended_at: "2026-12-13T10:00:00.000Z",
          duration_ms: 3_600_000,
        },
        {
          id: "entry-other",
          ticket_id: "ticket-2",
          started_at: "2026-12-14T11:00:00.000Z",
          ended_at: "2026-12-14T11:30:00.000Z",
          duration_ms: 1_800_000,
        },
      ],
    });

    const entries = await createDevBoardService({ client }).listTimeEntries("ticket-1");

    expect(entries).toEqual([
      {
        id: "entry-2",
        ticketId: "ticket-1",
        startedAt: "2026-12-14T10:00:00.000Z",
        endedAt: "2026-12-14T10:45:00.000Z",
        durationMs: 2_700_000,
      },
      {
        id: "entry-1",
        ticketId: "ticket-1",
        startedAt: "2026-12-13T09:00:00.000Z",
        endedAt: "2026-12-13T10:00:00.000Z",
        durationMs: 3_600_000,
      },
    ]);
    expect(hasCall(calls, "dev_board_time_entries", "eq", ["ticket_id", "ticket-1"])).toBe(true);
    expect(
      hasCall(calls, "dev_board_time_entries", "order", ["started_at", { ascending: false }]),
    ).toBe(true);
    expect(hasCall(calls, "dev_board_time_entries", "order", ["id", { ascending: false }])).toBe(
      true,
    );
    expect(hasCall(calls, "dev_board_time_entries", "limit", [200])).toBe(true);
  });
});
