import { describe, expect, it } from "vitest";

import type { ColumnId, Ticket } from "../types/board";
import type { TicketChange } from "./board-realtime";
import {
  appendTickets,
  applyRealtimeTicket,
  columnTickets,
  incrementCommentCount,
  removeTicket,
  restoreTicket,
  toColumnRecord,
  upsertTicket,
} from "./board-state";

function ticket(overrides: Partial<Ticket> & { id: string; column: ColumnId }): Ticket {
  return {
    projectId: "project-1",
    title: "Ticket",
    description: "",
    position: 1,
    priority: "med",
    createdAt: "2026-07-20T00:00:00.000Z",
    timerStartedAt: null,
    totalElapsedMs: 0,
    isPaused: false,
    lastMovedAt: "2026-07-20T00:00:00.000Z",
    branch: null,
    prUrl: null,
    ...overrides,
    responsibleName: overrides.responsibleName ?? null,
    startDate: overrides.startDate ?? null,
    dueDate: overrides.dueDate ?? null,
    complexity: overrides.complexity ?? null,
  };
}

describe("board-state", () => {
  it("builds a record with empty columns for missing pages", () => {
    const columns = toColumnRecord([
      {
        column: "backlog",
        tickets: [ticket({ id: "t1", column: "backlog" })],
        total: 1,
        nextCursor: null,
      },
    ]);

    expect(columns.backlog.total).toBe(1);
    expect(columns.done).toEqual({ column: "done", tickets: [], total: 0, nextCursor: null });
  });

  it("moves a ticket between columns and updates totals", () => {
    const columns = toColumnRecord([
      {
        column: "backlog",
        tickets: [ticket({ id: "t1", column: "backlog", position: 10 })],
        total: 1,
        nextCursor: null,
      },
      { column: "done", tickets: [], total: 0, nextCursor: null },
    ]);

    const moved = upsertTicket(columns, ticket({ id: "t1", column: "done", position: 5 }));

    expect(moved.backlog.tickets).toEqual([]);
    expect(moved.backlog.total).toBe(0);
    expect(moved.done.tickets.map((item) => item.id)).toEqual(["t1"]);
    expect(moved.done.total).toBe(1);
  });

  it("replaces a ticket in place without changing totals", () => {
    const columns = toColumnRecord([
      {
        column: "backlog",
        tickets: [ticket({ id: "t1", column: "backlog", position: 10 })],
        total: 1,
        nextCursor: null,
      },
    ]);

    const updated = upsertTicket(
      columns,
      ticket({ id: "t1", column: "backlog", position: 10, title: "Renamed" }),
    );

    expect(updated.backlog.total).toBe(1);
    expect(updated.backlog.tickets[0]?.title).toBe("Renamed");
  });

  it("removes a ticket and decrements the total", () => {
    const columns = toColumnRecord([
      {
        column: "todo",
        tickets: [ticket({ id: "t1", column: "todo" })],
        total: 1,
        nextCursor: null,
      },
    ]);

    const next = removeTicket(columns, ticket({ id: "t1", column: "todo" }));

    expect(next.todo.tickets).toEqual([]);
    expect(next.todo.total).toBe(0);
  });

  it("restores one optimistic ticket without discarding unrelated board updates", () => {
    const original = ticket({ id: "t1", column: "backlog", title: "Original" });
    const other = ticket({ id: "t2", column: "backlog", title: "Other" });
    const previous = toColumnRecord([
      { column: "backlog", tickets: [original, other], total: 2, nextCursor: null },
    ]);
    const optimistic = upsertTicket(
      previous,
      ticket({ ...original, column: "done", title: "Optimistic move" }),
    );
    const concurrent = upsertTicket(optimistic, ticket({ ...other, title: "Realtime update" }));

    const restored = restoreTicket(concurrent, previous, original.id);

    expect(restored.backlog.tickets.find((item) => item.id === original.id)?.title).toBe(
      "Original",
    );
    expect(restored.backlog.tickets.find((item) => item.id === other.id)?.title).toBe(
      "Realtime update",
    );
    expect(restored.backlog.total).toBe(2);
    expect(restored.done.tickets).toEqual([]);
    expect(restored.done.total).toBe(0);
  });

  it("restores an optimistically deleted ticket while retaining another change", () => {
    const original = ticket({ id: "t1", column: "backlog" });
    const previous = toColumnRecord([
      { column: "backlog", tickets: [original], total: 1, nextCursor: null },
    ]);
    const optimistic = removeTicket(previous, original);
    const concurrent = upsertTicket(
      optimistic,
      ticket({ id: "t2", column: "todo", title: "Realtime update" }),
    );

    const restored = restoreTicket(concurrent, previous, original.id);

    expect(restored.backlog.tickets.map((item) => item.id)).toEqual([original.id]);
    expect(restored.backlog.total).toBe(1);
    expect(restored.todo.tickets[0]?.title).toBe("Realtime update");
  });

  it("appends only unknown tickets with a new cursor", () => {
    const columns = toColumnRecord([
      {
        column: "backlog",
        tickets: [ticket({ id: "t1", column: "backlog" })],
        total: 3,
        nextCursor: "1",
      },
    ]);

    const next = appendTickets(
      columns,
      "backlog",
      [ticket({ id: "t1", column: "backlog" }), ticket({ id: "t2", column: "backlog" })],
      null,
      3,
    );

    expect(next.backlog.tickets.map((item) => item.id)).toEqual(["t1", "t2"]);
    expect(next.backlog.nextCursor).toBeNull();
  });

  it("preserves the previous comment count when the incoming ticket omits it", () => {
    const columns = toColumnRecord([
      {
        column: "backlog",
        tickets: [ticket({ id: "t1", column: "backlog", position: 10, commentCount: 3 })],
        total: 1,
        nextCursor: null,
      },
    ]);

    const updated = upsertTicket(
      columns,
      ticket({ id: "t1", column: "backlog", position: 10, title: "Renamed" }),
    );

    expect(updated.backlog.tickets[0]?.commentCount).toBe(3);
  });

  it("keeps an explicit incoming comment count over the previous one", () => {
    const columns = toColumnRecord([
      {
        column: "backlog",
        tickets: [ticket({ id: "t1", column: "backlog", position: 10, commentCount: 3 })],
        total: 1,
        nextCursor: null,
      },
    ]);

    const updated = upsertTicket(
      columns,
      ticket({ id: "t1", column: "backlog", position: 10, commentCount: 0 }),
    );

    expect(updated.backlog.tickets[0]?.commentCount).toBe(0);
  });

  it("preserves the comment count when a ticket moves columns", () => {
    const columns = toColumnRecord([
      {
        column: "todo",
        tickets: [ticket({ id: "t1", column: "todo", position: 10, commentCount: 2 })],
        total: 1,
        nextCursor: null,
      },
    ]);

    const moved = upsertTicket(columns, ticket({ id: "t1", column: "review", position: 5 }));

    expect(moved.review.tickets[0]?.commentCount).toBe(2);
  });

  it("increments a ticket comment count in place", () => {
    const columns = toColumnRecord([
      {
        column: "todo",
        tickets: [ticket({ id: "t1", column: "todo", commentCount: 2 })],
        total: 1,
        nextCursor: null,
      },
    ]);

    const next = incrementCommentCount(columns, "t1");

    expect(next.todo.tickets[0]?.commentCount).toBe(3);
    expect(next.todo.total).toBe(1);
  });

  it("increments from zero and ignores unknown tickets", () => {
    const columns = toColumnRecord([
      {
        column: "todo",
        tickets: [ticket({ id: "t1", column: "todo" })],
        total: 1,
        nextCursor: null,
      },
    ]);

    const next = incrementCommentCount(columns, "missing");

    expect(next.todo.tickets[0]?.commentCount).toBeUndefined();
    expect(incrementCommentCount(columns, "t1").todo.tickets[0]?.commentCount).toBe(1);
  });

  it("sorts flattened tickets by position descending with createdAt tie-break", () => {
    const columns = toColumnRecord([
      {
        column: "backlog",
        tickets: [
          ticket({
            id: "t1",
            column: "backlog",
            position: 2048,
            createdAt: "2026-07-20T00:00:00.000Z",
          }),
        ],
        total: 1,
        nextCursor: null,
      },
      {
        column: "todo",
        tickets: [
          ticket({
            id: "t2",
            column: "todo",
            position: 1024,
            createdAt: "2026-07-21T00:00:00.000Z",
          }),
        ],
        total: 1,
        nextCursor: null,
      },
    ]);

    expect(columnTickets(columns).map((item) => item.id)).toEqual(["t1", "t2"]);
  });

  it("sorts a column by position descending on upsert", () => {
    const columns = toColumnRecord([
      {
        column: "backlog",
        tickets: [
          ticket({
            id: "t1",
            column: "backlog",
            position: 1024,
            createdAt: "2026-07-25T00:00:00.000Z",
          }),
        ],
        total: 1,
        nextCursor: null,
      },
    ]);

    const next = upsertTicket(
      columns,
      ticket({
        id: "t2",
        column: "backlog",
        position: 2048,
        createdAt: "2026-07-20T00:00:00.000Z",
      }),
    );

    expect(next.backlog.tickets.map((item) => item.id)).toEqual(["t2", "t1"]);
  });

  describe("applyRealtimeTicket", () => {
    function change(overrides: Partial<TicketChange> & Pick<TicketChange, "action" | "ticket">) {
      return { fromColumn: null, ...overrides } satisfies TicketChange;
    }

    it("adds a newly created ticket to its column", () => {
      const columns = toColumnRecord([
        { column: "backlog", tickets: [], total: 2, nextCursor: null },
      ]);

      const next = applyRealtimeTicket(
        columns,
        change({ action: "insert", ticket: ticket({ id: "t1", column: "backlog" }) }),
      );

      expect(next.backlog.tickets.map((item) => item.id)).toEqual(["t1"]);
      expect(next.backlog.total).toBe(3);
    });

    it("ignores an echoed insert for a ticket already loaded", () => {
      const columns = toColumnRecord([
        {
          column: "backlog",
          tickets: [ticket({ id: "t1", column: "backlog" })],
          total: 1,
          nextCursor: null,
        },
      ]);

      const next = applyRealtimeTicket(
        columns,
        change({ action: "insert", ticket: ticket({ id: "t1", column: "backlog" }) }),
      );

      expect(next.backlog.total).toBe(1);
      expect(next.backlog.tickets).toHaveLength(1);
    });

    it("moves a loaded ticket between columns", () => {
      const columns = toColumnRecord([
        {
          column: "todo",
          tickets: [ticket({ id: "t1", column: "todo" })],
          total: 1,
          nextCursor: null,
        },
        { column: "review", tickets: [], total: 4, nextCursor: null },
      ]);

      const next = applyRealtimeTicket(
        columns,
        change({
          action: "update",
          fromColumn: "todo",
          ticket: ticket({ id: "t1", column: "review" }),
        }),
      );

      expect(next.todo.tickets).toEqual([]);
      expect(next.todo.total).toBe(0);
      expect(next.review.tickets.map((item) => item.id)).toEqual(["t1"]);
      expect(next.review.total).toBe(5);
    });

    it("adjusts totals when the ticket moved from an unloaded page", () => {
      const columns = toColumnRecord([
        { column: "backlog", tickets: [], total: 40, nextCursor: "25" },
        { column: "done", tickets: [], total: 3, nextCursor: null },
      ]);

      const next = applyRealtimeTicket(
        columns,
        change({
          action: "update",
          fromColumn: "backlog",
          ticket: ticket({ id: "t9", column: "done" }),
        }),
      );

      expect(next.backlog.total).toBe(39);
      expect(next.done.tickets.map((item) => item.id)).toEqual(["t9"]);
      expect(next.done.total).toBe(4);
    });

    it("updates fields in place without touching totals", () => {
      const columns = toColumnRecord([
        {
          column: "todo",
          tickets: [ticket({ id: "t1", column: "todo", commentCount: 2 })],
          total: 1,
          nextCursor: null,
        },
      ]);

      const next = applyRealtimeTicket(
        columns,
        change({
          action: "update",
          ticket: ticket({ id: "t1", column: "todo", title: "Renamed", commentCount: 2 }),
        }),
      );

      expect(next.todo.tickets[0]?.title).toBe("Renamed");
      expect(next.todo.total).toBe(1);
    });

    it("removes a loaded ticket and decrements its column", () => {
      const columns = toColumnRecord([
        {
          column: "done",
          tickets: [ticket({ id: "t1", column: "done" })],
          total: 1,
          nextCursor: null,
        },
      ]);

      const next = applyRealtimeTicket(
        columns,
        change({ action: "delete", ticket: ticket({ id: "t1", column: "done" }) }),
      );

      expect(next.done.tickets).toEqual([]);
      expect(next.done.total).toBe(0);
    });

    it("decrements the total for a deleted ticket outside the loaded page", () => {
      const columns = toColumnRecord([
        { column: "done", tickets: [], total: 10, nextCursor: "25" },
      ]);

      const next = applyRealtimeTicket(
        columns,
        change({ action: "delete", ticket: ticket({ id: "t9", column: "done" }) }),
      );

      expect(next.done.tickets).toEqual([]);
      expect(next.done.total).toBe(9);
    });
  });
});
