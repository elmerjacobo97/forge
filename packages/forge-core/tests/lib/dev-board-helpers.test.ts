import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyMoveTicket,
  positionAtEnd,
  positionAtStart,
  resolveUpdateEventType,
  startTimer,
  stopTimer,
  toTicketSummary,
} from "../../src/dev-board-helpers.js";
import type { Ticket } from "../../src/types.js";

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

describe("toTicketSummary", () => {
  it("keeps board-level data and drops heavy fields", () => {
    const summary = toTicketSummary(
      ticket("t1", "todo", 0, {
        description: "long text",
        branch: "feat/x",
        prUrl: "https://example.com/pr/1",
        responsibleName: "Ada Lovelace",
      }),
    );

    expect(summary).toEqual({
      id: "t1",
      projectId: "project-1",
      title: "t1",
      column: "todo",
      priority: "med",
      branch: "feat/x",
      prUrl: "https://example.com/pr/1",
      responsibleName: "Ada Lovelace",
      startDate: null,
      dueDate: null,
      complexity: null,
      createdAt: "2026-07-11T15:00:00.000Z",
    });
    expect("description" in summary).toBe(false);
  });
});

describe("positionAtStart", () => {
  it("returns 0 for an empty column", () => {
    expect(positionAtStart([])).toBe(0);
  });

  it("places above the highest position when sorted desc", () => {
    const column = [ticket("a", "todo", 100), ticket("b", "todo", 50)].sort(
      (a, b) => b.position - a.position,
    );
    expect(positionAtStart(column)).toBe(100 + 1024);
  });
});

describe("positionAtEnd", () => {
  it("returns 0 for an empty column", () => {
    expect(positionAtEnd([])).toBe(0);
  });

  it("places after the lowest position when sorted desc", () => {
    const column = [ticket("a", "todo", 100), ticket("b", "todo", 50)].sort(
      (a, b) => b.position - a.position,
    );
    expect(positionAtEnd(column)).toBe(50 - 1024);
  });
});

describe("startTimer / stopTimer", () => {
  it("starts a stopped ticket and accumulates elapsed on stop", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T15:00:00.000Z"));

    const started = startTimer(ticket("t1", "in_progress", 0));
    expect(started.timerStartedAt).toBe("2026-07-11T15:00:00.000Z");

    vi.setSystemTime(new Date("2026-07-11T15:00:10.000Z"));
    const stopped = stopTimer(started);
    expect(stopped).toMatchObject({
      timerStartedAt: null,
      totalElapsedMs: 10_000,
      isPaused: false,
    });
  });

  it("does not restart when already running or paused", () => {
    const running = ticket("t1", "in_progress", 0, {
      timerStartedAt: "2026-07-11T15:00:00.000Z",
    });
    expect(startTimer(running)).toBe(running);

    const paused = ticket("t2", "in_progress", 0, { isPaused: true });
    expect(startTimer(paused)).toBe(paused);
  });
});

describe("applyMoveTicket", () => {
  it("places at the start of the destination column by default", () => {
    const first = ticket("first", "todo", 100);
    const second = ticket("second", "todo", 50);
    const moving = ticket("moving", "backlog", 0);

    const moved = applyMoveTicket(moving, "todo", [first, second, moving]);

    expect(moved.column).toBe("todo");
    expect(moved.position).toBe(100 + 1024);
  });

  it("starts timer and updates lastMovedAt when entering in_progress", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T15:05:00.000Z"));
    const moving = ticket("moving", "todo", 0);

    const moved = applyMoveTicket(moving, "in_progress", [moving]);

    expect(moved).toMatchObject({
      column: "in_progress",
      timerStartedAt: "2026-07-11T15:05:00.000Z",
      lastMovedAt: "2026-07-11T15:05:00.000Z",
    });
  });

  it("starts timer when entering validation", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T15:06:00.000Z"));
    const moving = ticket("moving", "todo", 0);

    const moved = applyMoveTicket(moving, "validation", [moving]);

    expect(moved).toMatchObject({
      column: "validation",
      timerStartedAt: "2026-07-11T15:06:00.000Z",
    });
  });

  it("keeps the timer running between in_progress and validation and stops at review", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T15:10:00.000Z"));
    const running = ticket("moving", "in_progress", 0, {
      timerStartedAt: "2026-07-11T15:00:00.000Z",
    });

    const toValidation = applyMoveTicket(running, "validation", [running]);

    expect(toValidation).toMatchObject({
      column: "validation",
      timerStartedAt: "2026-07-11T15:00:00.000Z",
      totalElapsedMs: 0,
    });

    vi.setSystemTime(new Date("2026-07-11T15:20:00.000Z"));
    const toReview = applyMoveTicket(toValidation, "review", [toValidation]);

    expect(toReview).toMatchObject({
      column: "review",
      timerStartedAt: null,
      totalElapsedMs: 20 * 60_000,
    });
  });

  it("stops timer when leaving in_progress", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T15:00:00.000Z"));
    const moving = ticket("moving", "in_progress", 0, {
      timerStartedAt: "2026-07-11T14:59:00.000Z",
      totalElapsedMs: 1_000,
    });

    const moved = applyMoveTicket(moving, "review", [moving]);

    expect(moved).toMatchObject({
      column: "review",
      timerStartedAt: null,
      totalElapsedMs: 1_000 + 60_000,
    });
  });

  it("keeps lastMovedAt when column is unchanged", () => {
    const moving = ticket("moving", "todo", 0);
    const peer = ticket("peer", "todo", 100);

    const moved = applyMoveTicket(moving, "todo", [peer, moving]);

    expect(moved.lastMovedAt).toBe(moving.lastMovedAt);
    expect(moved.position).toBe(100 + 1024);
  });
});

describe("resolveUpdateEventType", () => {
  it("maps column changes to started / completed / moved", () => {
    const base = ticket("t1", "todo", 0);
    expect(resolveUpdateEventType(base, { ...base, column: "in_progress" })).toBe("started");
    expect(resolveUpdateEventType(base, { ...base, column: "validation" })).toBe("started");
    expect(resolveUpdateEventType(base, { ...base, column: "done" })).toBe("completed");
    expect(resolveUpdateEventType(base, { ...base, column: "review" })).toBe("moved");

    const running = ticket("t1", "in_progress", 0, {
      timerStartedAt: "2026-07-11T15:00:00.000Z",
    });
    expect(resolveUpdateEventType(running, { ...running, column: "validation" })).toBe("moved");
  });

  it("maps timer-only changes to paused / resumed", () => {
    const running = ticket("t1", "in_progress", 0, {
      timerStartedAt: "2026-07-11T15:00:00.000Z",
    });
    const stopped = { ...running, timerStartedAt: null };
    expect(resolveUpdateEventType(running, stopped)).toBe("paused");
    expect(resolveUpdateEventType(stopped, running)).toBe("resumed");
  });

  it("returns null when nothing timer/column related changed", () => {
    const base = ticket("t1", "todo", 0);
    expect(resolveUpdateEventType(base, { ...base, title: "Renamed" })).toBeNull();
  });
});
