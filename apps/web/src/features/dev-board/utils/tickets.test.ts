import { afterEach, describe, expect, it, vi } from "vitest";

import type { Ticket } from "../types/board";
import { compareTickets, moveTicket, planTicketMove, slotForIndex } from "./tickets";

afterEach(() => vi.useRealTimers());

function ticket(
  id: string,
  column: Ticket["column"],
  position: number,
  overrides: Partial<Ticket> = {},
): Ticket {
  return {
    id,
    projectId: "project-1",
    title: id,
    description: "",
    column,
    position,
    priority: "med",
    createdAt: "2026-07-11T15:00:00.000Z",
    timerStartedAt: null,
    totalElapsedMs: 0,
    isPaused: false,
    lastMovedAt: "2026-07-11T15:00:00.000Z",
    branch: null,
    prUrl: null,
    responsibleName: null,
    startDate: null,
    dueDate: null,
    complexity: null,
    ...overrides,
  };
}

describe("compareTickets", () => {
  it("orders by position descending, then createdAt descending, then id descending", () => {
    const oldestHigh = ticket("a", "todo", 2048, { createdAt: "2026-07-01T00:00:00.000Z" });
    const newerLow = ticket("b", "todo", 1024, { createdAt: "2026-07-20T00:00:00.000Z" });
    const tiedNew = ticket("c", "todo", 1024, { createdAt: "2026-07-21T00:00:00.000Z" });
    const tiedSameDate = ticket("d", "todo", 1024, { createdAt: "2026-07-21T00:00:00.000Z" });

    const sorted = [newerLow, tiedNew, oldestHigh, tiedSameDate].sort(compareTickets);

    expect(sorted.map((item) => item.id)).toEqual(["a", "d", "c", "b"]);
  });
});

describe("slotForIndex", () => {
  it("resolves top, middle, and bottom neighbors", () => {
    const items = [ticket("a", "todo", 2048), ticket("b", "todo", 1024)];

    expect(slotForIndex(items, 0)).toEqual({ aboveTicketId: null, belowTicketId: "a" });
    expect(slotForIndex(items, 1)).toEqual({ aboveTicketId: "a", belowTicketId: "b" });
    expect(slotForIndex(items, 2)).toEqual({ aboveTicketId: "b", belowTicketId: null });
    expect(slotForIndex([], 0)).toEqual({ aboveTicketId: null, belowTicketId: null });
  });
});

describe("planTicketMove / moveTicket", () => {
  it("places a moved ticket at the top of the destination column by default", () => {
    const top = ticket("top", "validation", 2048);
    const second = ticket("second", "validation", 1024);
    const moving = ticket("moving", "todo", 0);

    const moved = moveTicket(moving, "validation", [top, second, moving], null);

    expect(moved.column).toBe("validation");
    expect(moved.position).toBe(2048 + 1024);
  });

  it("places a dropped ticket between its visible neighbours using integer math", () => {
    const first = ticket("first", "todo", 100);
    const middle = ticket("middle", "todo", 51);
    const moving = ticket("moving", "todo", 0);

    const plan = planTicketMove(moving, "todo", [first, middle, moving], {
      aboveTicketId: "first",
      belowTicketId: "middle",
    });

    expect(plan.ticket.position).toBe(75);
    expect(plan.needsRebalance).toBe(false);
    expect(plan.ticket.lastMovedAt).toBe(moving.lastMovedAt);
  });

  it("places a dropped ticket at the bottom when belowTicketId is null after the last card", () => {
    const first = ticket("first", "validation", 2048);
    const last = ticket("last", "validation", 1024);

    const moved = moveTicket(first, "validation", [first, last], {
      aboveTicketId: "last",
      belowTicketId: null,
    });

    expect(moved.position).toBe(1024 - 1024);
  });

  it("flags needsRebalance when adjacent integer positions have no room between them", () => {
    const first = ticket("first", "validation", 100);
    const second = ticket("second", "validation", 99);
    const moving = ticket("moving", "validation", 0);

    const plan = planTicketMove(moving, "validation", [first, second, moving], {
      aboveTicketId: "first",
      belowTicketId: "second",
    });

    expect(plan.needsRebalance).toBe(true);
    expect(plan.ticket.position).toBeGreaterThan(99);
    expect(plan.ticket.position).toBeLessThan(100);
  });

  it("starts timer and updates stale timestamp when entering In Progress", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T15:05:00.000Z"));
    const moving = ticket("moving", "todo", 0);

    const moved = moveTicket(moving, "in_progress", [moving], null);

    expect(moved).toMatchObject({
      column: "in_progress",
      position: 0,
      timerStartedAt: "2026-07-11T15:05:00.000Z",
      lastMovedAt: "2026-07-11T15:05:00.000Z",
    });
  });

  it("starts the timer when entering Validation from To Do", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T15:06:00.000Z"));
    const moving = ticket("moving", "todo", 0);

    const moved = moveTicket(moving, "validation", [moving], null);

    expect(moved).toMatchObject({
      column: "validation",
      timerStartedAt: "2026-07-11T15:06:00.000Z",
    });
  });

  it("keeps the timer between In Progress and Validation and stops it at Review", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T15:10:00.000Z"));
    const running = ticket("moving", "in_progress", 0);
    running.timerStartedAt = "2026-07-11T15:00:00.000Z";

    const toValidation = moveTicket(running, "validation", [running], null);

    expect(toValidation).toMatchObject({
      column: "validation",
      timerStartedAt: "2026-07-11T15:00:00.000Z",
      totalElapsedMs: 0,
    });

    vi.setSystemTime(new Date("2026-07-11T15:20:00.000Z"));
    const toReview = moveTicket(toValidation, "review", [toValidation], null);

    expect(toReview).toMatchObject({
      column: "review",
      timerStartedAt: null,
      totalElapsedMs: 20 * 60_000,
    });
  });
});
