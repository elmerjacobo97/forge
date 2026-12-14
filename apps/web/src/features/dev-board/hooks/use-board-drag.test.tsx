// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { DragEndEvent } from "@dnd-kit/core";

import type { Ticket } from "../types/board";
import { useBoardDrag } from "./use-board-drag";

const ticket: Ticket = {
  id: "ticket-1",
  projectId: "project-1",
  title: "Move me",
  description: "",
  column: "backlog",
  position: 0,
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
};

function dragEnd(activeId: string, overId: string): DragEndEvent {
  return {
    active: { id: activeId },
    over: { id: overId },
  } as unknown as DragEndEvent;
}

describe("useBoardDrag", () => {
  it("does not commit when a ticket is dropped on itself", () => {
    const commitMove = vi.fn();
    const { result } = renderHook(() => useBoardDrag({ tickets: [ticket], commitMove }));

    act(() => result.current.handleDragEnd(dragEnd(ticket.id, ticket.id)));

    expect(commitMove).not.toHaveBeenCalled();
  });

  it("moves a ticket dropped into an empty column", () => {
    const commitMove = vi.fn();
    const { result } = renderHook(() => useBoardDrag({ tickets: [ticket], commitMove }));

    act(() => result.current.handleDragEnd(dragEnd(ticket.id, "todo")));

    expect(commitMove).toHaveBeenCalledTimes(1);
    expect(commitMove).toHaveBeenCalledWith(expect.objectContaining({ column: "todo" }), null);
  });
});
