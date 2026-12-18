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

import { useNotificationsRealtime } from "./use-notifications-realtime";

const row = {
  id: "11111111-1111-4111-8111-111111111111",
  kind: "doc_comment",
  title: 'Ada commented on "Spec 34"',
  body: "Looks good!",
  href: "/docs?doc=22222222-2222-4222-8222-222222222222",
  entity_type: "doc",
  entity_id: "22222222-2222-4222-8222-222222222222",
  actor_name: "Ada",
  read_at: null,
  created_at: "2026-12-18T20:30:00+00:00",
};

function handlerFor(event: string) {
  const call = channelMock.on.mock.calls.find(
    ([type, filter]) => type === "broadcast" && filter?.event === event,
  );
  return call?.[2] as (message: { payload: unknown }) => void;
}

describe("useNotificationsRealtime", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    channelMock.on.mockReturnValue(channelMock);
    channelMock.subscribe.mockReturnValue(channelMock);
    channel.mockReturnValue(channelMock);
    getSession.mockResolvedValue({ data: { session: { access_token: "access-token" } } });
    setAuth.mockResolvedValue(undefined);
  });

  it("subscribes to notifications:<userId> and dispatches valid changes", async () => {
    const onNotificationChange = vi.fn();

    const { unmount } = renderHook(() => useNotificationsRealtime("user-1", onNotificationChange));

    await vi.waitFor(() => expect(channelMock.subscribe).toHaveBeenCalled());

    expect(setAuth).toHaveBeenCalledWith("access-token");
    expect(channel).toHaveBeenCalledWith("notifications:user-1", { config: { private: true } });

    act(() => {
      handlerFor("notifications:item")({ payload: { action: "insert", notification: row } });
    });

    expect(onNotificationChange).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "insert",
        notification: expect.objectContaining({ id: row.id, title: row.title }),
      }),
    );

    unmount();
    expect(removeChannel).toHaveBeenCalledWith(channelMock);
  });

  it("no-ops without userId and warns on CHANNEL_ERROR", async () => {
    renderHook(() => useNotificationsRealtime(undefined, vi.fn()));
    expect(channel).not.toHaveBeenCalled();

    channelMock.subscribe.mockImplementation((callback: (status: string, error: Error) => void) => {
      callback("CHANNEL_ERROR", new Error("denied"));
      return channelMock;
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderHook(() => useNotificationsRealtime("user-1", vi.fn()));
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    warn.mockRestore();
  });
});
