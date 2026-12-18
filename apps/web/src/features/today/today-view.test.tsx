// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const createWorkLogAction = vi.hoisted(() => vi.fn());
const updateWorkLogAction = vi.hoisted(() => vi.fn());
vi.mock("@/features/work-log/actions", () => ({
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

vi.mock("@/features/work-log/hooks/use-work-log-realtime", () => ({
  useWorkLogRealtime: vi.fn(),
}));

import { useWorkLogRealtime } from "@/features/work-log/hooks/use-work-log-realtime";
import { buildWeeklyMarkdown } from "@/features/work-log/utils/weekly-markdown";
import { TodayView } from "./today-view";
import type { TodayData } from "./types";

const projectId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

const populatedData: TodayData = {
  todayDate: "2026-12-18",
  inProgressTickets: [
    {
      id: "ticket-1",
      projectId,
      projectName: "Forge",
      title: "Build Today view",
      priority: "high",
      isPaused: false,
      timerStartedAt: "2026-12-18T09:00:00.000Z",
      totalElapsedMs: 5_400_000, // 1h 30m
      lastMovedAt: "2026-12-18T09:00:00.000Z",
      prUrl: "https://github.com/acme/forge/pull/35",
    },
  ],
  reviewInbox: [
    {
      ticketId: "ticket-2",
      projectId,
      projectName: "Forge",
      title: "Polish Weekly Summary",
      column: "review",
      prUrl: "https://github.com/acme/forge/pull/34",
      lastMovedAt: "2026-12-17T16:00:00.000Z",
      comment: { author: "agent", excerpt: "Ready for review" },
    },
  ],
  todayWorkLogs: [
    {
      id: "wl-1",
      projectId,
      summary: "Daily standup",
      kind: "meeting",
      durationMinutes: 15,
      participants: ["ana"],
      notes: null,
      occurredAt: "2026-12-18T09:30:00.000Z",
      createdAt: "2026-12-18T09:30:00.000Z",
      updatedAt: "2026-12-18T09:30:00.000Z",
    },
  ],
  projects: [{ id: projectId, name: "Forge" }],
  weekly: {
    weekStart: "2026-12-14",
    weekEnd: "2026-12-20",
    weekLabel: "Dec 14 – Dec 20, 2026",
    activeTicketCount: 3,
    completedTicketCount: 1,
    workLogCount: 2,
    devElapsedMs: 7_200_000, // 2h
    workLogMinutes: 45,
    tickets: [
      {
        id: "ticket-1",
        projectId,
        projectName: "Forge",
        title: "Build Today view",
        column: "in_progress",
        totalElapsedMs: 5_400_000,
        weekElapsedMs: 5_400_000,
      },
      {
        id: "ticket-done",
        projectId,
        projectName: "Forge",
        title: "Ship Work Log",
        column: "done",
        totalElapsedMs: 1_800_000,
        weekElapsedMs: 1_800_000,
      },
    ],
    workLogs: [
      {
        id: "wl-1",
        projectId,
        summary: "Daily standup",
        kind: "meeting",
        durationMinutes: 15,
        participants: ["ana"],
        notes: null,
        occurredAt: "2026-12-18T09:30:00.000Z",
        createdAt: "2026-12-18T09:30:00.000Z",
        updatedAt: "2026-12-18T09:30:00.000Z",
      },
      {
        id: "wl-2",
        projectId: null,
        summary: "Design review",
        kind: "review",
        durationMinutes: 30,
        participants: [],
        notes: null,
        occurredAt: "2026-12-16T14:00:00.000Z",
        createdAt: "2026-12-16T14:00:00.000Z",
        updatedAt: "2026-12-16T14:00:00.000Z",
      },
    ],
  },
};

const emptyData: TodayData = {
  todayDate: "2026-12-18",
  inProgressTickets: [],
  reviewInbox: [],
  todayWorkLogs: [],
  projects: [],
  weekly: {
    weekStart: "2026-12-14",
    weekEnd: "2026-12-20",
    weekLabel: "Dec 14 – Dec 20, 2026",
    activeTicketCount: 0,
    completedTicketCount: 0,
    workLogCount: 0,
    devElapsedMs: 0,
    workLogMinutes: 0,
    tickets: [],
    workLogs: [],
  },
};

let writeText: ReturnType<typeof vi.fn>;

afterEach(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  vi.clearAllMocks();
  createWorkLogAction.mockResolvedValue({ ok: true });
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, {
    clipboard: { writeText },
  });
});

describe("TodayView", () => {
  it("renders focus tickets, review inbox, today work logs, and weekly summary with links", () => {
    render(<TodayView data={populatedData} />);

    expect(screen.getByRole("heading", { name: "Today" })).toBeTruthy();

    const ticketLink = screen.getByRole("link", { name: "Build Today view" });
    expect(ticketLink.getAttribute("href")).toBe(`/dev-board/${projectId}`);
    expect(screen.getByText("Running")).toBeTruthy();
    expect(screen.getByText("1h 30m")).toBeTruthy();

    const prLinks = screen.getAllByRole("link", { name: "PR" });
    expect(prLinks[0]?.getAttribute("href")).toBe("https://github.com/acme/forge/pull/35");

    expect(screen.getByRole("link", { name: "Polish Weekly Summary" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open Inbox" }).getAttribute("href")).toBe(
      "/dev-board/inbox",
    );

    expect(screen.getByText("Daily standup")).toBeTruthy();
    expect(screen.getByText("2h")).toBeTruthy();
    expect(screen.getByText("45m")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open Summary" }).getAttribute("href")).toBe(
      "/work-log?tab=summary",
    );
  });

  it("submits inline Quick Log with default meeting kind and preset, clears input, and refreshes", async () => {
    render(<TodayView data={populatedData} />);

    const summaryInput = screen.getByLabelText("Quick log summary") as HTMLInputElement;
    fireEvent.change(summaryInput, { target: { value: "Architecture alignment" } });
    fireEvent.click(screen.getByRole("button", { name: "30m" }));
    fireEvent.submit(summaryInput.closest("form")!);

    await waitFor(() => {
      expect(createWorkLogAction).toHaveBeenCalledWith({
        summary: "Architecture alignment",
        kind: "meeting",
        projectId: null,
        durationMinutes: 30,
        participants: [],
        notes: null,
      });
    });

    expect(summaryInput.value).toBe("");
    expect(toastSuccess).toHaveBeenCalledWith("Work log saved.");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("preserves typed text and shows error alert when inline Quick Log fails", async () => {
    createWorkLogAction.mockResolvedValue({
      ok: false,
      message: "Summary must be at least 2 characters.",
    });

    render(<TodayView data={populatedData} />);

    const summaryInput = screen.getByLabelText("Quick log summary") as HTMLInputElement;
    fireEvent.change(summaryInput, { target: { value: "x" } });
    fireEvent.submit(summaryInput.closest("form")!);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Summary must be at least 2 characters.");
    });

    expect(summaryInput.value).toBe("x");
    expect(toastError).toHaveBeenCalledWith("Summary must be at least 2 characters.");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("opens QuickLogDialog when clicking Details", () => {
    render(<TodayView data={populatedData} />);

    fireEvent.click(screen.getByRole("button", { name: "Details" }));

    expect(screen.getByRole("heading", { name: "Log work" })).toBeTruthy();
  });

  it("copies buildWeeklyMarkdown output to clipboard and handles empty states cleanly", async () => {
    const { rerender } = render(<TodayView data={populatedData} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy Markdown" }));

    const expectedPopulated = buildWeeklyMarkdown({
      weekStart: populatedData.weekly.weekStart,
      weekEnd: populatedData.weekly.weekEnd,
      tickets: populatedData.weekly.tickets,
      workLogs: populatedData.weekly.workLogs,
      projects: populatedData.projects,
    });

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expectedPopulated);
    });
    expect(toastSuccess).toHaveBeenCalledWith("Weekly summary copied to clipboard.");

    rerender(<TodayView data={emptyData} />);

    expect(screen.getByText("No tickets in progress")).toBeTruthy();
    expect(screen.getByText("Review Inbox is empty")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Open Dev Board" })).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: /Copy Markdown|Copied/ }));

    const expectedEmpty = buildWeeklyMarkdown({
      weekStart: emptyData.weekly.weekStart,
      weekEnd: emptyData.weekly.weekEnd,
      tickets: [],
      workLogs: [],
      projects: [],
    });

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expectedEmpty);
    });
  });

  it("handles rejected network error on inline Quick Log and preserves typed text", async () => {
    createWorkLogAction.mockRejectedValue(new Error("Network offline"));

    render(<TodayView data={populatedData} />);

    const summaryInput = screen.getByLabelText("Quick log summary") as HTMLInputElement;
    fireEvent.change(summaryInput, { target: { value: "Incident follow-up" } });
    fireEvent.submit(summaryInput.closest("form")!);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Network offline");
    });

    expect(summaryInput.value).toBe("Incident follow-up");
    expect(toastError).toHaveBeenCalledWith("Network offline");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("prevents duplicate submissions on rapid consecutive submits and toggles duration presets", async () => {
    let resolveAction: ((value: { ok: true }) => void) | undefined;
    createWorkLogAction.mockImplementation(
      () =>
        new Promise<{ ok: true }>((resolve) => {
          resolveAction = resolve;
        }),
    );

    render(<TodayView data={populatedData} />);

    const summaryInput = screen.getByLabelText("Quick log summary") as HTMLInputElement;
    fireEvent.change(summaryInput, { target: { value: "Double submit guard" } });

    const preset30 = screen.getByRole("button", { name: "30m" });
    fireEvent.click(preset30);
    fireEvent.click(preset30); // toggle off -> null

    const form = summaryInput.closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(createWorkLogAction).toHaveBeenCalledTimes(1);
    expect(createWorkLogAction).toHaveBeenCalledWith({
      summary: "Double submit guard",
      kind: "meeting",
      projectId: null,
      durationMinutes: null,
      participants: [],
      notes: null,
    });

    resolveAction?.({ ok: true });
    await waitFor(() => {
      expect(summaryInput.value).toBe("");
    });
  });

  it("hides unsafe PR URLs, renders paused state, overflows Review Inbox beyond 5 items, and reports clipboard errors", async () => {
    writeText.mockRejectedValueOnce(new Error("Clipboard denied"));

    const edgeData: TodayData = {
      ...populatedData,
      inProgressTickets: [
        {
          ...populatedData.inProgressTickets[0]!,
          id: "ticket-paused",
          isPaused: true,
          timerStartedAt: null,
          prUrl: "javascript:alert(1)",
        },
      ],
      reviewInbox: Array.from({ length: 6 }, (_, index) => ({
        ticketId: `inbox-${index}`,
        projectId,
        projectName: "Forge",
        title: `Review item ${index + 1}`,
        column: index % 2 === 0 ? "validation" : "review",
        prUrl: index === 0 ? "javascript:alert(2)" : null,
        lastMovedAt: "2026-12-18T10:00:00.000Z",
        comment: null,
      })),
    };

    render(<TodayView data={edgeData} />);

    expect(screen.getByText("Paused")).toBeTruthy();
    expect(screen.queryAllByRole("link", { name: "PR" })).toHaveLength(0);
    expect(screen.getByText(/\+1 more in/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Copy Markdown" }));
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith("Could not copy to clipboard.");
    });
  });

  it("refreshes /today with debounce when realtime work log events arrive", () => {
    vi.useFakeTimers();

    render(
      <TodayView
        userId="user-1"
        data={populatedData}
      />,
    );

    const onRealtimeChange = vi.mocked(useWorkLogRealtime).mock.lastCall?.[1];
    expect(vi.mocked(useWorkLogRealtime)).toHaveBeenCalledWith("user-1", expect.any(Function));
    if (!onRealtimeChange) throw new Error("TodayView did not subscribe to work log realtime.");

    act(() => {
      onRealtimeChange({ action: "insert", workLog: populatedData.todayWorkLogs[0]! });
      onRealtimeChange({ action: "update", workLog: populatedData.todayWorkLogs[0]! });
    });

    expect(refresh).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
