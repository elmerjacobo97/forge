// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";

const adjustTicketTimeAction = vi.hoisted(() => vi.fn());
const getTimeEntriesAction = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ adjustTicketTimeAction, getTimeEntriesAction }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import type { Ticket } from "../types/board";
import { TicketTimeDialog } from "./ticket-time-dialog";

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: "ticket-1",
    projectId: "project-1",
    title: "Adjust me",
    description: "",
    column: "in_progress",
    position: 0,
    priority: "med",
    createdAt: "2026-09-12T09:00:00.000Z",
    timerStartedAt: "2026-09-12T10:00:00.000Z",
    totalElapsedMs: 0,
    isPaused: false,
    lastMovedAt: "2026-09-12T10:00:00.000Z",
    branch: null,
    prUrl: null,
    ...overrides,
    responsibleName: overrides.responsibleName ?? null,
    startDate: overrides.startDate ?? null,
    dueDate: overrides.dueDate ?? null,
    complexity: overrides.complexity ?? null,
  };
}

const onAdjusted = vi.fn();
const onOpenChange = vi.fn();

function renderDialog(ticket: Ticket) {
  render(
    <TicketTimeDialog
      ticket={ticket}
      open
      onOpenChange={onOpenChange}
      onAdjusted={onAdjusted}
    />,
  );
}

function inputValue(label: string): string {
  return (screen.getByLabelText(label) as HTMLInputElement).value;
}

beforeEach(() => {
  vi.clearAllMocks();
  getTimeEntriesAction.mockResolvedValue({ ok: true, data: [] });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TicketTimeDialog", () => {
  it("opens Active timer with Running badge and retro-stops with the chosen duration", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-09-12T12:00:00.000Z"));
    adjustTicketTimeAction.mockResolvedValue({
      ok: true,
      data: makeTicket({ isPaused: true, timerStartedAt: null }),
    });

    renderDialog(makeTicket());

    expect(screen.getByText("Running")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Active timer" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Log time" })).toBeTruthy();
    expect(inputValue("Hours")).toBe("2");

    fireEvent.click(screen.getByRole("button", { name: "1h" }));
    fireEvent.click(screen.getByRole("button", { name: "Stop timer" }));

    await waitFor(() => {
      expect(adjustTicketTimeAction).toHaveBeenCalledWith({
        ticketId: "ticket-1",
        action: "stop_at",
        endedAt: "2026-09-12T11:00:00.000Z",
      });
    });
    expect(onAdjusted).toHaveBeenCalledWith(expect.objectContaining({ id: "ticket-1" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("extends beyond the running session by moving the start back", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-09-12T10:10:00.000Z"));
    adjustTicketTimeAction.mockResolvedValue({
      ok: true,
      data: makeTicket({ isPaused: true, timerStartedAt: null }),
    });

    renderDialog(makeTicket());

    fireEvent.click(screen.getByRole("button", { name: "1h" }));

    expect(screen.getByText(/start moves back/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Stop timer" }));

    await waitFor(() => {
      expect(adjustTicketTimeAction).toHaveBeenCalledWith({
        ticketId: "ticket-1",
        action: "stop_with_duration",
        durationMs: 3_600_000,
      });
    });
  });

  it("prefills only the running segment, ignoring earlier logged time", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-09-12T12:00:00.000Z"));

    renderDialog(
      makeTicket({ totalElapsedMs: 3_600_000, timerStartedAt: "2026-09-12T11:30:00.000Z" }),
    );

    await waitFor(() => expect(getTimeEntriesAction).toHaveBeenCalledWith("ticket-1"));
    expect(inputValue("Hours")).toBe("0");
    expect(inputValue("Minutes")).toBe("30");
  });

  it("opens directly in Log time for a 0m ticket, rejects 0m, and logs manual time", async () => {
    adjustTicketTimeAction.mockResolvedValue({
      ok: true,
      data: makeTicket({ column: "todo", timerStartedAt: null, totalElapsedMs: 2_700_000 }),
    });

    renderDialog(makeTicket({ column: "todo", timerStartedAt: null, totalElapsedMs: 0 }));

    expect(screen.getByRole("tab", { name: "Log time" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Active timer" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Log time" }));
    expect(screen.getByText("Duration must be greater than zero.")).toBeTruthy();
    expect(adjustTicketTimeAction).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Minutes"), { target: { value: "45" } });
    fireEvent.click(screen.getByRole("button", { name: "Log time" }));

    await waitFor(() => {
      expect(adjustTicketTimeAction).toHaveBeenCalledWith({
        ticketId: "ticket-1",
        action: "add_entry",
        durationMs: 2_700_000,
      });
    });
    expect(vi.mocked(toast.success)).toHaveBeenCalledWith("Time logged.");
    expect(onAdjusted).toHaveBeenCalledWith(expect.objectContaining({ totalElapsedMs: 2_700_000 }));
  });

  it("logs manual time on a past date selected from the Calendar popover", async () => {
    adjustTicketTimeAction.mockResolvedValue({
      ok: true,
      data: makeTicket({ column: "done", timerStartedAt: null, totalElapsedMs: 3_600_000 }),
    });

    renderDialog(makeTicket({ column: "done", timerStartedAt: null, totalElapsedMs: 0 }));

    fireEvent.click(screen.getByRole("button", { name: "1h" }));
    fireEvent.click(screen.getByRole("button", { name: "Today" }));

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const expectedEndedAt = new Date(
      yesterday.getFullYear(),
      yesterday.getMonth(),
      yesterday.getDate(),
      23,
      59,
      59,
    ).toISOString();

    const dayButtons = screen
      .getAllByRole("button")
      .filter(
        (button) =>
          button.getAttribute("data-day") === yesterday.toLocaleDateString() &&
          !(button as HTMLButtonElement).disabled,
      );
    expect(dayButtons.length).toBeGreaterThan(0);
    fireEvent.click(dayButtons[0]);

    fireEvent.click(screen.getByRole("button", { name: "Log time" }));

    await waitFor(() => {
      expect(adjustTicketTimeAction).toHaveBeenCalledWith({
        ticketId: "ticket-1",
        action: "add_entry",
        durationMs: 3_600_000,
        endedAt: expectedEndedAt,
      });
    });
  });

  it("edits an intermediate session and removes a session with 2-step confirmation in History", async () => {
    const entries = [
      {
        id: "entry-2",
        ticketId: "ticket-1",
        startedAt: "2026-09-12T10:00:00.000Z",
        endedAt: "2026-09-12T11:00:00.000Z",
        durationMs: 3_600_000,
      },
      {
        id: "entry-1",
        ticketId: "ticket-1",
        startedAt: "2026-09-11T08:00:00.000Z",
        endedAt: "2026-09-11T10:00:00.000Z",
        durationMs: 7_200_000,
      },
    ];
    getTimeEntriesAction
      .mockResolvedValueOnce({ ok: true, data: entries })
      .mockResolvedValueOnce({
        ok: true,
        data: [entries[0], { ...entries[1], durationMs: 5_400_000 }],
      })
      .mockResolvedValueOnce({ ok: true, data: [entries[0]] });

    adjustTicketTimeAction
      .mockResolvedValueOnce({
        ok: true,
        data: makeTicket({ column: "review", timerStartedAt: null, totalElapsedMs: 9_000_000 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        data: makeTicket({ column: "review", timerStartedAt: null, totalElapsedMs: 3_600_000 }),
      });

    renderDialog(
      makeTicket({ column: "review", timerStartedAt: null, totalElapsedMs: 10_800_000 }),
    );

    const historyTab = await screen.findByRole("tab", { name: "History (2)" });
    fireEvent.click(historyTab);

    const rows = await screen.findAllByRole("listitem");
    expect(rows).toHaveLength(2);

    fireEvent.click(within(rows[1]).getByRole("button", { name: "Edit" }));
    fireEvent.change(within(rows[1]).getByLabelText("Edit hours"), { target: { value: "1" } });
    fireEvent.change(within(rows[1]).getByLabelText("Edit minutes"), { target: { value: "30" } });
    fireEvent.click(within(rows[1]).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(adjustTicketTimeAction).toHaveBeenCalledWith({
        ticketId: "ticket-1",
        action: "update_entry",
        entryId: "entry-1",
        durationMs: 5_400_000,
      });
    });
    expect(vi.mocked(toast.success)).toHaveBeenCalledWith("Session updated.");

    await waitFor(() => expect(within(rows[1]).queryByRole("button", { name: "Save" })).toBeNull());

    // A click on a disabled button is dropped, so wait until the save has settled.
    const removeButton = within(rows[1]).getByRole<HTMLButtonElement>("button", { name: "Remove" });
    await waitFor(() => expect(removeButton.disabled).toBe(false));
    fireEvent.click(removeButton);
    fireEvent.click(within(rows[1]).getByRole("button", { name: "Confirm remove" }));

    await waitFor(() => {
      expect(adjustTicketTimeAction).toHaveBeenCalledWith({
        ticketId: "ticket-1",
        action: "delete_entry",
        entryId: "entry-1",
      });
    });
    expect(vi.mocked(toast.success)).toHaveBeenCalledWith("Session removed.");
    await screen.findByRole("tab", { name: "History (1)" });
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("falls back to setting the total in History when a legacy ticket has no sessions", async () => {
    getTimeEntriesAction.mockResolvedValue({ ok: true, data: [] });
    adjustTicketTimeAction.mockResolvedValue({
      ok: true,
      data: makeTicket({ column: "review", timerStartedAt: null, totalElapsedMs: 3_600_000 }),
    });

    renderDialog(makeTicket({ column: "review", timerStartedAt: null, totalElapsedMs: 3_600_000 }));

    fireEvent.click(screen.getByRole("tab", { name: "History (0)" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Set total" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Set total" }));

    await waitFor(() => {
      expect(adjustTicketTimeAction).toHaveBeenCalledWith({
        ticketId: "ticket-1",
        action: "set_total",
        durationMs: 3_600_000,
      });
    });
  });

  it("shows a toast and keeps entered values open when the server action fails", async () => {
    adjustTicketTimeAction.mockResolvedValue({ ok: false, message: "boom" });

    renderDialog(makeTicket({ column: "todo", timerStartedAt: null, totalElapsedMs: 0 }));

    fireEvent.change(screen.getByLabelText("Minutes"), { target: { value: "45" } });
    fireEvent.click(screen.getByRole("button", { name: "Log time" }));

    await waitFor(() => expect(vi.mocked(toast.error)).toHaveBeenCalledWith("boom"));
    expect(inputValue("Minutes")).toBe("45");
    expect(onAdjusted).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
