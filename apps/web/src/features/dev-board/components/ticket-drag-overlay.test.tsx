// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";

import type { Ticket } from "../types/board";
import { TicketCard } from "./ticket-card";
import { TicketDragOverlay } from "./ticket-drag-overlay";

const ticket: Ticket = {
  id: "ticket-1",
  projectId: "project-1",
  title: "Planning metadata",
  description: "Metadata shared by the card and overlay",
  column: "backlog",
  position: 0,
  priority: "high",
  createdAt: "2026-09-12T10:00:00.000Z",
  timerStartedAt: null,
  totalElapsedMs: 300_000,
  isPaused: true,
  lastMovedAt: "2026-09-12T10:00:00.000Z",
  branch: null,
  prUrl: null,
  responsibleName: "Ada Lovelace",
  startDate: "2026-09-28T19:00:00.000Z",
  dueDate: "2026-09-29T19:00:00.000Z",
  complexity: "medium",
  commentCount: 2,
};

const noop = () => {};

function metadata(root: HTMLElement) {
  return {
    badges: root.querySelector(".mt-2.flex.flex-wrap")?.outerHTML,
    dates: root.querySelector(".mt-2.flex.flex-col")?.outerHTML,
    footer: root.querySelector(".border-t")?.outerHTML,
  };
}

describe("TicketDragOverlay", () => {
  it("keeps the card's priority, planning, and footer metadata", async () => {
    const { getByTestId } = render(
      <>
        <div data-testid="card">
          <DndContext>
            <TicketCard
              ticket={ticket}
              onOpen={noop}
              onEdit={noop}
              onComments={noop}
              onAdjust={noop}
              onMoveToColumn={noop}
              onUpdate={noop}
              onDelete={noop}
            />
          </DndContext>
        </div>
        <div data-testid="overlay">
          <TicketDragOverlay ticket={ticket} />
        </div>
      </>,
    );

    await waitFor(() => {
      expect(getByTestId("card").querySelectorAll("time")).toHaveLength(2);
      expect(getByTestId("overlay").querySelectorAll("time")).toHaveLength(2);
    });

    const cardMetadata = metadata(getByTestId("card"));
    const overlayMetadata = metadata(getByTestId("overlay"));

    expect(cardMetadata.badges).toContain("High");
    expect(cardMetadata.badges).toContain("Medium");
    expect(cardMetadata.dates).toContain("Start");
    expect(cardMetadata.dates).toContain("End");
    expect(cardMetadata.footer).toContain("Ada Lovelace");
    expect(cardMetadata.footer).toContain("5:00");
    expect(cardMetadata.footer).toContain("2");
    expect(overlayMetadata).toEqual(cardMetadata);
  });
});
