// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { noopTicketActions } from "@/test/ticket-actions";
import { COLUMNS, type Ticket } from "../types/board";
import { TicketActionsProvider } from "./ticket-actions-provider";
import { TicketCardMenu } from "./ticket-card-menu";

function makeTicket(column: Ticket["column"]): Ticket {
  return {
    id: "ticket-1",
    projectId: "project-1",
    title: "Zero time ticket",
    description: "",
    column,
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
}

describe("TicketCardMenu", () => {
  it.each(COLUMNS)("offers Adjust time for a 0m ticket in %s", async (column) => {
    render(
      <TicketActionsProvider actions={noopTicketActions}>
        <TicketCardMenu ticket={makeTicket(column)} />
      </TicketActionsProvider>,
    );

    fireEvent.mouseDown(screen.getByRole("button", { name: "Ticket actions" }), {
      button: 0,
      ctrlKey: false,
    });

    expect(await screen.findByRole("menuitem", { name: "Adjust time" })).toBeTruthy();
  });
});
