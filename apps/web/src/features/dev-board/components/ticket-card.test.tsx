// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";

import { noopTicketActions } from "@/test/ticket-actions";
import type { Ticket } from "../types/board";
import { formatLocalDateTime } from "../utils/planning-dates";
import { TicketActionsProvider } from "./ticket-actions-provider";
import { TicketCard } from "./ticket-card";

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: "ticket-1",
    projectId: "project-1",
    title: "Timer ticket",
    description: "",
    column: "in_progress",
    position: 0,
    priority: "med",
    createdAt: "2026-09-12T10:00:00.000Z",
    timerStartedAt: "2026-09-12T10:00:00.000Z",
    totalElapsedMs: 120_000,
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

function timerText(markup: string): string {
  return markup.match(/>(\d+:\d{2}(?::\d{2})?)</)?.[1] ?? "";
}

function renderCard(ticket: Ticket): string {
  return renderToString(
    <DndContext>
      <TicketActionsProvider actions={noopTicketActions}>
        <TicketCard ticket={ticket} />
      </TicketActionsProvider>
    </DndContext>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TicketCard", () => {
  it("server-renders the stored elapsed time, not the running clock", () => {
    const now = vi.spyOn(Date, "now");

    now.mockReturnValue(Date.parse("2026-09-12T10:02:00.000Z"));
    expect(timerText(renderCard(makeTicket()))).toBe("2:00");

    now.mockReturnValue(Date.parse("2026-09-12T10:03:05.000Z"));
    expect(timerText(renderCard(makeTicket()))).toBe("2:00");
  });

  it("renders the responsible as Resp. plus the name", () => {
    const markup = renderCard(makeTicket({ responsibleName: "Ada Lovelace" }));

    expect(markup).toContain("Resp:");
    expect(markup).toContain("Ada Lovelace");
  });

  it("renders planning metadata in the local timezone after hydration", async () => {
    const startDate = "2026-09-28T21:29:00.000Z";
    const dueDate = "2026-09-29T21:29:00.000Z";
    const { container } = render(
      <DndContext>
        <TicketActionsProvider actions={noopTicketActions}>
          <TicketCard ticket={makeTicket({ startDate, dueDate, complexity: "medium" })} />
        </TicketActionsProvider>
      </DndContext>,
    );

    await waitFor(() => {
      expect(container.textContent).toContain("Start");
      expect(container.textContent).toContain("End");
      expect(container.textContent).toContain(formatLocalDateTime(startDate));
      expect(container.textContent).toContain(formatLocalDateTime(dueDate));
    });
    expect(container.innerHTML).toContain(`datetime="${startDate}"`);
    expect(container.innerHTML).toContain(`datetime="${dueDate}"`);
  });

  it.each([
    ["low", "Low"],
    ["med", "Medium"],
    ["high", "High"],
  ] as const)("shows the %s priority label on the card", (priority, label) => {
    expect(renderCard(makeTicket({ priority }))).toContain(label);
  });

  it("shows the complexity label next to the planning dates", () => {
    const markup = renderCard(
      makeTicket({ complexity: "medium", startDate: "2026-09-28T19:00:00.000Z" }),
    );

    expect(markup).toContain('aria-label="Medium complexity"');
    expect(markup).toContain(">Medium</");
  });

  it("omits empty planning metadata from the card", () => {
    const markup = renderCard(makeTicket());

    expect(markup).not.toContain("complexity");
    expect(markup).not.toContain("<time");
    expect(markup).not.toContain("Start");
    expect(markup).not.toContain("End");
  });

  it("server-renders the total elapsed time for a paused ticket", () => {
    const markup = renderCard(
      makeTicket({ timerStartedAt: null, isPaused: true, totalElapsedMs: 65_000 }),
    );

    expect(timerText(markup)).toBe("1:05");
  });

  it("opens the ticket from the card, does not render a grip handle, and keeps the menu isolated", () => {
    const onOpen = vi.fn();
    const ticket = makeTicket({ title: "Open me" });
    const { getByRole, queryByRole } = render(
      <DndContext>
        <TicketActionsProvider actions={{ ...noopTicketActions, onOpen }}>
          <TicketCard ticket={ticket} />
        </TicketActionsProvider>
      </DndContext>,
    );

    expect(queryByRole("button", { name: "Drag" })).toBeNull();

    fireEvent.click(getByRole("button", { name: "Ticket actions" }));
    expect(onOpen).not.toHaveBeenCalled();

    fireEvent.click(getByRole("button", { name: "Open me" }));
    expect(onOpen).toHaveBeenCalledWith(ticket);
  });

  it("stops pointerdown propagation on the actions trigger so opening the menu never starts a drag", () => {
    const parentPointerDown = vi.fn();
    const ticket = makeTicket({ title: "Draggable card" });
    const { getByRole } = render(
      <div onPointerDown={parentPointerDown}>
        <DndContext>
          <TicketActionsProvider actions={noopTicketActions}>
            <TicketCard ticket={ticket} />
          </TicketActionsProvider>
        </DndContext>
      </div>,
    );

    fireEvent.pointerDown(getByRole("button", { name: "Ticket actions" }));
    expect(parentPointerDown).not.toHaveBeenCalled();

    fireEvent.pointerDown(getByRole("button", { name: "Draggable card" }));
    expect(parentPointerDown).toHaveBeenCalledTimes(1);
  });
});
