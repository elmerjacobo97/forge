// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";

vi.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("../actions", () => ({
  createTicketAction: vi.fn(),
  deleteTicketAction: vi.fn(),
  moveTicketAction: vi.fn(),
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
vi.mock("./ticket-detail-dialog", () => ({
  TicketDetailDialog: ({
    open,
    ticket,
    onOpenChange,
    onEdit,
  }: {
    open: boolean;
    ticket: { title: string } | null;
    onOpenChange: (open: boolean) => void;
    onEdit: () => void;
  }) =>
    open && ticket ? (
      <div>
        {`Detail ${ticket.title}`}
        <button onClick={() => onOpenChange(false)}>Close</button>
        <button onClick={onEdit}>Edit</button>
      </div>
    ) : null,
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
    expect(renderBoard("in_progress", null)).not.toContain("Detail Ship inbox");
  });

  it("stays closed when the page passes null for an invalid id", () => {
    expect(renderBoard("in_progress", null)).not.toContain("Detail Ship inbox");
  });

  it("opens the detail of a ticket that belongs to the project", () => {
    window.history.replaceState(null, "", `/dev-board/project-1?ticket=${openedTicket.id}`);
    expect(renderBoard("in_progress", openedTicket)).toContain("Detail Ship inbox");
  });

  it("opens the same linked ticket again after closing it, and edits from the detail", () => {
    const project: Project = {
      id: "project-1",
      name: "Forge",
      description: "",
      status: "in_progress",
      createdAt: "2026-09-23T00:00:00.000Z",
    };
    const props = { project, userId: "user-1", initialColumns };
    window.history.replaceState(null, "", `/dev-board/project-1?ticket=${openedTicket.id}`);
    const board = (
      <ProjectBoard
        {...props}
        initialTicket={openedTicket}
      />
    );
    const view = render(board);

    fireEvent.click(view.getByRole("button", { name: "Close" }));
    expect(view.queryByText("Detail Ship inbox")).toBeNull();
    expect(window.location.search).toBe("");

    view.rerender(<ProjectBoard {...board.props} />);
    window.history.replaceState(null, "", `/dev-board/project-1?ticket=${openedTicket.id}`);
    view.rerender(<ProjectBoard {...board.props} />);
    expect(view.getByText("Detail Ship inbox")).toBeTruthy();

    fireEvent.click(view.getByRole("button", { name: "Edit" }));
    expect(view.getByText("Edit Ship inbox")).toBeTruthy();
    view.unmount();
    window.history.replaceState(null, "", "/");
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
