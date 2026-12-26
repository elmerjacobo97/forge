// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { DragEndEvent, DragOverEvent, DragStartEvent } from "@dnd-kit/core";

import type { Ticket } from "../types/board";
import { useBoardDrag } from "./use-board-drag";

function makeTicket(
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
    createdAt: "2026-09-12T10:00:00.000Z",
    timerStartedAt: null,
    totalElapsedMs: 0,
    isPaused: false,
    lastMovedAt: "2026-09-12T10:00:00.000Z",
    branch: null,
    prUrl: null,
    responsibleName: null,
    startDate: null,
    dueDate: null,
    complexity: null,
    ...overrides,
  };
}

function dragStart(activeId: string): DragStartEvent {
  return { active: { id: activeId } } as unknown as DragStartEvent;
}

function dragOver(
  activeId: string,
  overId: string,
  rects?: { activeTop: number; activeHeight: number; overTop: number; overHeight: number },
): DragOverEvent {
  return {
    active: {
      id: activeId,
      rect: rects
        ? { current: { translated: { top: rects.activeTop, height: rects.activeHeight } } }
        : { current: { translated: null } },
    },
    over: {
      id: overId,
      rect: rects ? { top: rects.overTop, height: rects.overHeight } : undefined,
    },
  } as unknown as DragOverEvent;
}

function dragEnd(
  activeId: string,
  overId: string,
  rects?: { activeTop: number; activeHeight: number; overTop: number; overHeight: number },
): DragEndEvent {
  return dragOver(activeId, overId, rects) as unknown as DragEndEvent;
}

describe("useBoardDrag", () => {
  it("does not commit when a ticket is dropped on itself in the same column", () => {
    const ticket = makeTicket("ticket-1", "backlog", 0);
    const commitMove = vi.fn();
    const { result } = renderHook(() => useBoardDrag({ tickets: [ticket], commitMove }));

    act(() => {
      result.current.handleDragStart(dragStart(ticket.id));
      result.current.handleDragEnd(dragEnd(ticket.id, ticket.id));
    });

    expect(commitMove).not.toHaveBeenCalled();
  });

  it("moves a ticket dropped into an empty column to the top", () => {
    const ticket = makeTicket("ticket-1", "backlog", 0);
    const commitMove = vi.fn();
    const { result } = renderHook(() => useBoardDrag({ tickets: [ticket], commitMove }));

    act(() => result.current.handleDragEnd(dragEnd(ticket.id, "todo")));

    expect(commitMove).toHaveBeenCalledTimes(1);
    expect(commitMove).toHaveBeenCalledWith(
      expect.objectContaining({
        ticket: expect.objectContaining({ column: "todo", position: 0 }),
        slot: null,
      }),
      null,
    );
  });

  it("moves a ticket to the top of a non-empty column when dropped on the column container", () => {
    const moving = makeTicket("moving", "todo", 0);
    const top = makeTicket("top", "validation", 2048);
    const bottom = makeTicket("bottom", "validation", 1024);
    const commitMove = vi.fn();
    const { result } = renderHook(() =>
      useBoardDrag({ tickets: [moving, top, bottom], commitMove }),
    );

    act(() => {
      result.current.handleDragStart(dragStart("moving"));
      result.current.handleDragOver(dragOver("moving", "validation"));
      result.current.handleDragEnd(dragEnd("moving", "validation"));
    });

    expect(commitMove).toHaveBeenCalledTimes(1);
    expect(commitMove).toHaveBeenCalledWith(
      expect.objectContaining({
        ticket: expect.objectContaining({ column: "validation", position: 3072 }),
        slot: { aboveTicketId: null, belowTicketId: "top" },
      }),
      null,
    );
  });

  it("reorders a ticket upward within the same column (validation)", () => {
    const first = makeTicket("first", "validation", 2048);
    const second = makeTicket("second", "validation", 1024);
    const third = makeTicket("third", "validation", 0);
    const commitMove = vi.fn();
    const { result } = renderHook(() =>
      useBoardDrag({ tickets: [first, second, third], commitMove }),
    );

    act(() => {
      result.current.handleDragStart(dragStart("third"));
      result.current.handleDragEnd(dragEnd("third", "first"));
    });

    expect(commitMove).toHaveBeenCalledTimes(1);
    expect(commitMove).toHaveBeenCalledWith(
      expect.objectContaining({
        ticket: expect.objectContaining({ column: "validation", position: 3072 }),
        slot: { aboveTicketId: null, belowTicketId: "first" },
      }),
      null,
    );
  });

  it("reorders a ticket downward within the same column", () => {
    const first = makeTicket("first", "validation", 2048);
    const second = makeTicket("second", "validation", 1024);
    const third = makeTicket("third", "validation", 0);
    const commitMove = vi.fn();
    const { result } = renderHook(() =>
      useBoardDrag({ tickets: [first, second, third], commitMove }),
    );

    act(() => {
      result.current.handleDragStart(dragStart("first"));
      result.current.handleDragEnd(dragEnd("first", "third"));
    });

    expect(commitMove).toHaveBeenCalledTimes(1);
    expect(commitMove).toHaveBeenCalledWith(
      expect.objectContaining({
        ticket: expect.objectContaining({ column: "validation", position: -1024 }),
        slot: { aboveTicketId: "third", belowTicketId: null },
      }),
      null,
    );
  });

  it("inserts a ticket into the exact slot when dragged across columns onto a card", () => {
    const moving = makeTicket("moving", "todo", 0);
    const first = makeTicket("first", "validation", 2048);
    const second = makeTicket("second", "validation", 1024);
    const commitMove = vi.fn();
    const { result } = renderHook(() =>
      useBoardDrag({ tickets: [moving, first, second], commitMove }),
    );

    act(() => {
      result.current.handleDragStart(dragStart("moving"));
      // Upper half of `second` -> lands between `first` and `second`.
      result.current.handleDragOver(
        dragOver("moving", "second", {
          activeTop: 100,
          activeHeight: 80,
          overTop: 120,
          overHeight: 80,
        }),
      );
      result.current.handleDragEnd(dragEnd("moving", "moving"));
    });

    expect(commitMove).toHaveBeenCalledTimes(1);
    expect(commitMove).toHaveBeenCalledWith(
      expect.objectContaining({
        ticket: expect.objectContaining({ column: "validation", position: 1536 }),
        slot: { aboveTicketId: "first", belowTicketId: "second" },
      }),
      null,
    );
  });

  it("places a ticket below the hovered card when dropped on its lower half across columns", () => {
    const moving = makeTicket("moving", "todo", 0);
    const first = makeTicket("first", "validation", 2048);
    const second = makeTicket("second", "validation", 1024);
    const commitMove = vi.fn();
    const { result } = renderHook(() =>
      useBoardDrag({ tickets: [moving, first, second], commitMove }),
    );

    act(() => {
      result.current.handleDragStart(dragStart("moving"));
      result.current.handleDragOver(
        dragOver("moving", "second", {
          activeTop: 170,
          activeHeight: 80,
          overTop: 120,
          overHeight: 80,
        }),
      );
      result.current.handleDragEnd(dragEnd("moving", "moving"));
    });

    expect(commitMove).toHaveBeenCalledWith(
      expect.objectContaining({
        ticket: expect.objectContaining({ column: "validation", position: 0 }),
        slot: { aboveTicketId: "second", belowTicketId: null },
      }),
      null,
    );
  });

  it("preserves the original running timer when dragging across an intermediate non-timer column", () => {
    const running = makeTicket("running", "in_progress", 0, {
      timerStartedAt: "2026-09-12T10:00:00.000Z",
    });
    const commitMove = vi.fn();
    const { result } = renderHook(() => useBoardDrag({ tickets: [running], commitMove }));

    act(() => {
      result.current.handleDragStart(dragStart("running"));
      result.current.handleDragOver(dragOver("running", "review"));
      result.current.handleDragOver(dragOver("running", "validation"));
      result.current.handleDragEnd(dragEnd("running", "validation"));
    });

    expect(commitMove).toHaveBeenCalledWith(
      expect.objectContaining({
        ticket: expect.objectContaining({
          column: "validation",
          timerStartedAt: "2026-09-12T10:00:00.000Z",
        }),
      }),
      null,
    );
  });
});
