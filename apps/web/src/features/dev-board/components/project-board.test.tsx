// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";

vi.mock("../actions", () => ({
  createTicketAction: vi.fn(),
  deleteTicketAction: vi.fn(),
  updateTicketAction: vi.fn(),
}));
vi.mock("../hooks/use-board-realtime", () => ({ useBoardRealtime: vi.fn() }));
vi.mock("./column-view", () => ({
  ColumnView: ({ columnId, tickets }: { columnId: string; tickets: Ticket[] }) => (
    <ul>
      {tickets
        .filter((ticket) => ticket.column === columnId)
        .map((ticket) => (
          <li key={ticket.id}>{ticket.title}</li>
        ))}
    </ul>
  ),
}));
vi.mock("./stale-move-prompt", () => ({ StaleMovePrompt: () => null }));
vi.mock("./ticket-comments-dialog", () => ({ TicketCommentsDialog: () => null }));
vi.mock("./ticket-drag-overlay", () => ({ TicketDragOverlay: () => null }));
vi.mock("./ticket-form", () => ({
  TicketForm: ({ open, editTicket }: { open: boolean; editTicket: { title: string } | null }) =>
    open && editTicket ? <div>{`Edit ${editTicket.title}`}</div> : null,
}));
vi.mock("./ticket-time-dialog", () => ({ TicketTimeDialog: () => null }));

import { COLUMNS, type Ticket } from "../types/board";
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS } from "../types/project";
import type { Project, ProjectStatus } from "../types/project";
import type { ColumnPage } from "../types/board";
import { useBoardRealtime } from "../hooks/use-board-realtime";
import { ProjectBoard } from "./project-board";

const initialColumns: ColumnPage[] = COLUMNS.map((column) => ({
  column,
  tickets: [],
  total: 0,
  nextCursor: null,
}));

function renderBoard(status: ProjectStatus, initialTicket: Ticket | null = null): string {
  const project: Project = {
    id: "project-1",
    name: "Forge",
    description: "Dev tools",
    status,
    createdAt: "2026-09-23T00:00:00.000Z",
  };

  return renderToString(
    <ProjectBoard
      project={project}
      userId="user-1"
      initialColumns={initialColumns}
      initialTicket={initialTicket}
    />,
  );
}

const openedTicket: Ticket = {
  id: "424964d8-28d7-47cf-81ee-6714c5df47b9",
  projectId: "project-1",
  title: "Ship inbox",
  description: "",
  column: "review",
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
};

describe("ProjectBoard opened ticket", () => {
  it("stays closed when the page passes null for another project's ticket", () => {
    expect(renderBoard("in_progress", null)).not.toContain("Edit Ship inbox");
  });

  it("stays closed when the page passes null for an invalid id", () => {
    expect(renderBoard("in_progress", null)).not.toContain("Edit Ship inbox");
  });

  it("opens the edit dialog for a ticket that belongs to the project", () => {
    expect(renderBoard("in_progress", openedTicket)).toContain("Edit Ship inbox");
  });
});

describe("ProjectBoard meeting shortcut", () => {
  it("starts a meeting with the current project preselected", () => {
    expect(renderBoard("planned")).toContain(
      'href="/meetings/new?projectId=project-1&amp;returnTo=project"',
    );
    expect(renderBoard("planned")).toContain("New meeting");
  });
});

describe("ProjectBoard status badge", () => {
  it.each(PROJECT_STATUSES)("shows the current %s status", (status) => {
    const markup = renderBoard(status);

    expect(markup).toContain(`aria-label="Project status: ${PROJECT_STATUS_LABELS[status]}"`);
    expect(markup).toContain(PROJECT_STATUS_LABELS[status]);
  });
});

afterEach(() => vi.restoreAllMocks());

describe("ProjectBoard realtime ticket changes", () => {
  const project: Project = {
    id: "project-1",
    name: "Forge",
    description: "Dev tools",
    status: "in_progress",
    createdAt: "2026-09-23T00:00:00.000Z",
  };

  function mountBoard() {
    return render(
      <ProjectBoard
        project={project}
        userId="user-1"
        initialColumns={initialColumns}
        initialTicket={null}
      />,
    );
  }

  function realtimeTicketHandler() {
    const handlers = vi.mocked(useBoardRealtime).mock.lastCall?.[1];
    if (!handlers) throw new Error("ProjectBoard did not subscribe to realtime.");
    return handlers.onTicketChange;
  }

  it("applies a ticket change that belongs to this project", () => {
    const { container } = mountBoard();

    act(() =>
      realtimeTicketHandler()({
        action: "insert",
        fromColumn: null,
        ticket: { ...openedTicket, id: "own", title: "Own ticket", column: "in_progress" },
      }),
    );

    expect(container.textContent).toContain("Own ticket");
  });

  it("ignores a ticket change that belongs to another project", () => {
    const { container } = mountBoard();

    act(() =>
      realtimeTicketHandler()({
        action: "update",
        fromColumn: "todo",
        ticket: {
          ...openedTicket,
          id: "other",
          projectId: "project-2",
          title: "Other project ticket",
          column: "in_progress",
        },
      }),
    );

    expect(container.textContent).not.toContain("Other project ticket");
  });
});

describe("ProjectBoard stale-ticket interval", () => {
  it("does not restart the interval when unrelated project props rerender the board", () => {
    const setIntervalSpy = vi.spyOn(window, "setInterval");
    const project: Project = {
      id: "project-1",
      name: "Forge",
      description: "Dev tools",
      status: "in_progress",
      createdAt: "2026-09-23T00:00:00.000Z",
    };
    const props = {
      userId: "user-1",
      initialColumns,
      initialTicket: null,
    };
    const view = render(
      <ProjectBoard
        {...props}
        project={project}
      />,
    );

    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    view.rerender(
      <ProjectBoard
        {...props}
        project={{ ...project, name: "Forge Platform" }}
      />,
    );

    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
  });
});
