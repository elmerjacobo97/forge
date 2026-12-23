// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
  usePathname: () => "/work-log",
}));

const deleteWorkLogAction = vi.hoisted(() => vi.fn());
const createWorkLogAction = vi.hoisted(() => vi.fn());
const updateWorkLogAction = vi.hoisted(() => vi.fn());
vi.mock("./actions", () => ({
  deleteWorkLogAction,
  createWorkLogAction,
  updateWorkLogAction,
}));

const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({
  toast: {
    success: toastSuccess,
    error: toastError,
  },
}));

vi.mock("./hooks/use-work-log-realtime", () => ({
  useWorkLogRealtime: vi.fn(),
}));

import { useWorkLogRealtime } from "./hooks/use-work-log-realtime";
import { WorkLogView } from "./work-log";
import { getWeekBounds } from "./utils/week";

const projectId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

const sampleEntry = {
  id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
  projectId,
  summary: "Weekly sync with team",
  kind: "meeting" as const,
  durationMinutes: 45,
  participants: ["alice", "bob"],
  notes: "Agreed on release date.",
  occurredAt: "2026-12-16T15:00:00.000Z",
  createdAt: "2026-12-16T15:05:00.000Z",
  updatedAt: "2026-12-16T15:05:00.000Z",
};

const sampleTicket = {
  id: "t1",
  projectId,
  projectName: "Forge",
  title: "Ship Work Log",
  column: "done",
  totalElapsedMs: 3_600_000,
  weekElapsedMs: 3_600_000,
};

beforeEach(() => {
  vi.clearAllMocks();
  deleteWorkLogAction.mockResolvedValue({ ok: true });
  Object.assign(navigator, {
    clipboard: {
      writeText: vi.fn().mockResolvedValue(undefined),
    },
  });
});

describe("WorkLogView", () => {
  it("renders entries, navigates weeks, and deletes an entry after confirmation", async () => {
    render(
      <WorkLogView
        bounds={getWeekBounds("2026-12-14")}
        currentWeekStart="2026-12-14"
        filters={{
          week: "2026-12-14",
          tab: "entries",
          kind: "all",
          projectId: "all",
          participant: "all",
        }}
        data={{
          workLogs: [sampleEntry],
          allWeekWorkLogs: [sampleEntry],
          tickets: [sampleTicket],
          projects: [{ id: projectId, name: "Forge" }],
          participants: ["alice", "bob"],
        }}
      />,
    );

    expect(screen.getByText("Weekly sync with team")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Previous week" }));
    expect(replace).toHaveBeenCalledWith(expect.stringContaining("week=2026-12-07"));

    fireEvent.mouseDown(screen.getByRole("button", { name: "Actions for Weekly sync with team" }), {
      button: 0,
      ctrlKey: false,
    });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(deleteWorkLogAction).toHaveBeenCalledWith(sampleEntry.id);
    });
    expect(toastSuccess).toHaveBeenCalledWith("Work log deleted.");
  });

  it("copies weekly markdown on Weekly Summary tab and handles empty week cleanly", async () => {
    const { rerender } = render(
      <WorkLogView
        bounds={getWeekBounds("2026-12-14")}
        currentWeekStart="2026-12-14"
        filters={{
          week: "2026-12-14",
          tab: "summary",
          kind: "all",
          projectId: "all",
          participant: "all",
        }}
        data={{
          workLogs: [sampleEntry],
          allWeekWorkLogs: [sampleEntry],
          tickets: [sampleTicket],
          projects: [{ id: projectId, name: "Forge" }],
          participants: ["alice", "bob"],
        }}
      />,
    );

    expect(screen.getByText("Ship Work Log")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy Markdown" }));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining("Weekly sync with team (45m)"),
      );
    });
    expect(toastSuccess).toHaveBeenCalledWith("Weekly summary copied to clipboard.");

    rerender(
      <WorkLogView
        bounds={getWeekBounds("2026-12-14")}
        currentWeekStart="2026-12-14"
        filters={{
          week: "2026-12-14",
          tab: "summary",
          kind: "all",
          projectId: "all",
          participant: "all",
        }}
        data={{
          workLogs: [],
          allWeekWorkLogs: [],
          tickets: [],
          projects: [],
          participants: [],
        }}
      />,
    );

    expect(screen.getByText(/No activity recorded for this week/i)).toBeTruthy();
  });

  it("applies realtime inserts, updates, and deletes in place and refreshes on unknown project", () => {
    render(
      <WorkLogView
        userId="user-1"
        bounds={getWeekBounds("2026-12-14")}
        currentWeekStart="2026-12-14"
        filters={{
          week: "2026-12-14",
          tab: "entries",
          kind: "all",
          projectId: "all",
          participant: "all",
        }}
        data={{
          workLogs: [sampleEntry],
          allWeekWorkLogs: [sampleEntry],
          tickets: [sampleTicket],
          projects: [{ id: projectId, name: "Forge" }],
          participants: ["alice", "bob"],
        }}
      />,
    );

    const onRealtimeChange = vi.mocked(useWorkLogRealtime).mock.lastCall?.[1];
    expect(vi.mocked(useWorkLogRealtime)).toHaveBeenCalledWith("user-1", expect.any(Function));
    if (!onRealtimeChange) throw new Error("WorkLogView did not subscribe to realtime.");

    const cliEntry = {
      id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec502",
      projectId,
      summary: "Logged from CLI agent",
      kind: "milestone" as const,
      durationMinutes: 20,
      participants: ["carol"],
      notes: null,
      occurredAt: "2026-12-18T16:00:00+00:00",
      createdAt: "2026-12-18T16:00:00+00:00",
      updatedAt: "2026-12-18T16:00:00+00:00",
    };

    act(() => {
      onRealtimeChange({ action: "insert", workLog: cliEntry });
    });

    expect(screen.getByText("Logged from CLI agent")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Entries (2)" })).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();

    act(() => {
      onRealtimeChange({
        action: "update",
        workLog: { ...cliEntry, summary: "Updated from MCP", projectId: "unknown-project-id" },
      });
    });

    expect(screen.getByText("Updated from MCP")).toBeTruthy();
    expect(refresh).toHaveBeenCalledTimes(1);

    act(() => {
      onRealtimeChange({ action: "delete", workLog: cliEntry });
    });

    expect(screen.queryByText("Updated from MCP")).toBeNull();
    expect(screen.getByRole("tab", { name: "Entries (1)" })).toBeTruthy();
  });
});
