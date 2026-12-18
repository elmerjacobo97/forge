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

import { useWorkLogRealtime } from "./use-work-log-realtime";

const row = {
  id: "wl-1",
  project_id: "project-1",
  summary: "CLI work log",
  kind: "milestone",
  duration_minutes: 30,
  participants: ["alice"],
  notes: "Shipped realtime",
  occurred_at: "2026-12-18T14:00:00+00:00",
  created_at: "2026-12-18T14:00:00+00:00",
  updated_at: "2026-12-18T14:00:00+00:00",
};

function handlerFor(event: string) {
  const call = channelMock.on.mock.calls.find(
    ([type, filter]) => type === "broadcast" && filter?.event === event,
  );
  return call?.[2] as (message: { payload: unknown }) => void;
}

describe("useWorkLogRealtime", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    channelMock.on.mockReturnValue(channelMock);
    channelMock.subscribe.mockReturnValue(channelMock);
    channel.mockReturnValue(channelMock);
    getSession.mockResolvedValue({ data: { session: { access_token: "access-token" } } });
    setAuth.mockResolvedValue(undefined);
  });

  it("subscribes to the user's private channel and dispatches work log events", async () => {
    const onWorkLogChange = vi.fn();

    const { unmount } = renderHook(() => useWorkLogRealtime("user-1", onWorkLogChange));

    await vi.waitFor(() => expect(channelMock.subscribe).toHaveBeenCalled());

    expect(setAuth).toHaveBeenCalledWith("access-token");
    expect(channel).toHaveBeenCalledWith("work-log:user-1", { config: { private: true } });

    act(() => {
      handlerFor("work-log:entry")({ payload: { action: "insert", work_log: row } });
    });

    expect(onWorkLogChange).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "insert",
        workLog: expect.objectContaining({ id: "wl-1", summary: "CLI work log" }),
      }),
    );

    unmount();

    expect(removeChannel).toHaveBeenCalledWith(channelMock);
  });

  it("does not subscribe when userId is undefined", () => {
    renderHook(() => useWorkLogRealtime(undefined, vi.fn()));

    expect(getSession).not.toHaveBeenCalled();
    expect(channel).not.toHaveBeenCalled();
  });

  it("ignores malformed payloads", async () => {
    const onWorkLogChange = vi.fn();

    renderHook(() => useWorkLogRealtime("user-1", onWorkLogChange));

    await vi.waitFor(() => expect(channelMock.on).toHaveBeenCalled());

    act(() => {
      handlerFor("work-log:entry")({ payload: { action: "invalid" } });
    });

    expect(onWorkLogChange).not.toHaveBeenCalled();
  });

  it("warns without throwing when the subscription is rejected", async () => {
    channelMock.subscribe.mockImplementation((callback: (status: string, error: Error) => void) => {
      callback("CHANNEL_ERROR", new Error("forbidden"));
      return channelMock;
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderHook(() => useWorkLogRealtime("user-1", vi.fn()));

    await vi.waitFor(() => expect(warn).toHaveBeenCalled());

    warn.mockRestore();
  });
});
