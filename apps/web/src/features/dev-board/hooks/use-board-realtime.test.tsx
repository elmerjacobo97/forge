// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const channelMock = vi.hoisted(() => ({
  on: vi.fn(),
  subscribe: vi.fn(),
}));
const getSession = vi.hoisted(() => vi.fn());
const setAuth = vi.hoisted(() => vi.fn());
const channel = vi.hoisted(() => vi.fn());
const removeChannel = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/browser", () => ({
  supabase: {
    auth: { getSession },
    realtime: { setAuth },
    channel,
    removeChannel,
  },
}));

import { useBoardRealtime } from "./use-board-realtime";

const row = {
  id: "t1",
  project_id: "project-1",
  title: "Ticket",
  description: "",
  column_id: "todo",
  position: 10,
  priority: "med",
  created_at: "2026-07-20T00:00:00.000Z",
  timer_started_at: null,
  total_elapsed_ms: 0,
  is_paused: false,
  last_moved_at: "2026-07-20T00:00:00.000Z",
  branch: null,
  pr_url: null,
  responsible_name: null,
  start_date: null,
  due_date: null,
  complexity: null,
};

function handlerFor(event: string) {
  const call = channelMock.on.mock.calls.find(
    ([type, filter]) => type === "broadcast" && filter?.event === event,
  );
  return call?.[2] as (message: { payload: unknown }) => void;
}

describe("useBoardRealtime", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    channelMock.on.mockReturnValue(channelMock);
    channelMock.subscribe.mockReturnValue(channelMock);
    channel.mockReturnValue(channelMock);
    getSession.mockResolvedValue({ data: { session: { access_token: "access-token" } } });
    setAuth.mockResolvedValue(undefined);
  });

  it("subscribes to the user's private channel and dispatches board events", async () => {
    const onTicketChange = vi.fn();
    const onCommentChange = vi.fn();

    const { unmount } = renderHook(() =>
      useBoardRealtime("user-1", { onTicketChange, onCommentChange }),
    );

    await vi.waitFor(() => expect(channelMock.subscribe).toHaveBeenCalled());

    expect(setAuth).toHaveBeenCalledWith("access-token");
    expect(channel).toHaveBeenCalledWith("dev-board:user-1", { config: { private: true } });

    act(() => {
      handlerFor("dev-board:ticket")({ payload: { action: "insert", ticket: row } });
      handlerFor("dev-board:comment")({
        payload: { action: "insert", comment: { ticket_id: "t1" } },
      });
    });

    expect(onTicketChange).toHaveBeenCalledWith(
      expect.objectContaining({ action: "insert", ticket: expect.objectContaining({ id: "t1" }) }),
    );
    expect(onCommentChange).toHaveBeenCalledWith({ ticketId: "t1" });

    unmount();

    expect(removeChannel).toHaveBeenCalledWith(channelMock);
  });

  it("ignores malformed payloads", async () => {
    const onTicketChange = vi.fn();

    renderHook(() => useBoardRealtime("user-1", { onTicketChange, onCommentChange: vi.fn() }));

    await vi.waitFor(() => expect(channelMock.on).toHaveBeenCalled());

    act(() => {
      handlerFor("dev-board:ticket")({ payload: { action: "moved" } });
    });

    expect(onTicketChange).not.toHaveBeenCalled();
  });

  it("warns without throwing when the subscription is rejected", async () => {
    channelMock.subscribe.mockImplementation((callback: (status: string, error: Error) => void) => {
      callback("CHANNEL_ERROR", new Error("nope"));
      return channelMock;
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderHook(() =>
      useBoardRealtime("user-1", { onTicketChange: vi.fn(), onCommentChange: vi.fn() }),
    );

    await vi.waitFor(() => expect(warn).toHaveBeenCalled());

    warn.mockRestore();
  });
});
