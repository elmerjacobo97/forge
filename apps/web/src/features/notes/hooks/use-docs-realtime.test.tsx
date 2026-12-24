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

import { useDocsRealtime } from "./use-docs-realtime";

const docRow = {
  id: "doc-1",
  project_id: "proj-1",
  title: "Realtime Spec",
  kind: "spec",
  status: "draft",
  updated_at: "2026-12-18T20:15:00+00:00",
};

const commentRow = {
  id: "comment-1",
  note_id: "doc-1",
  author_name: "Client",
  body: "Approved!",
  section_id: null,
  section_title: null,
  resolved_at: null,
  created_at: "2026-12-18T20:16:00+00:00",
};

function handlerFor(event: string) {
  const call = channelMock.on.mock.calls.find(
    ([type, filter]) => type === "broadcast" && filter?.event === event,
  );
  return call?.[2] as (message: { payload: unknown }) => void;
}

describe("useDocsRealtime", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    channelMock.on.mockReturnValue(channelMock);
    channelMock.subscribe.mockReturnValue(channelMock);
    channel.mockReturnValue(channelMock);
    getSession.mockResolvedValue({ data: { session: { access_token: "access-token" } } });
    setAuth.mockResolvedValue(undefined);
  });

  it("subscribes to the user's private docs channel and dispatches doc and comment events", async () => {
    const onDocChange = vi.fn();
    const onCommentChange = vi.fn();

    const { unmount } = renderHook(() =>
      useDocsRealtime("user-1", { onDocChange, onCommentChange }),
    );

    await vi.waitFor(() => expect(channelMock.subscribe).toHaveBeenCalled());

    expect(setAuth).toHaveBeenCalledWith("access-token");
    expect(channel).toHaveBeenCalledWith("docs:user-1", { config: { private: true } });

    act(() => {
      handlerFor("docs:doc")({ payload: { action: "insert", doc: docRow } });
      handlerFor("docs:comment")({ payload: { action: "insert", comment: commentRow } });
    });

    expect(onDocChange).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "insert",
        doc: expect.objectContaining({ id: "doc-1", title: "Realtime Spec" }),
      }),
    );
    expect(onCommentChange).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "insert",
        comment: expect.objectContaining({ id: "comment-1", noteId: "doc-1" }),
      }),
    );

    unmount();

    expect(removeChannel).toHaveBeenCalledWith(channelMock);
  });

  it("does not subscribe when userId is undefined or no handlers are provided", () => {
    renderHook(() => useDocsRealtime(undefined, { onDocChange: vi.fn() }));
    renderHook(() => useDocsRealtime("user-1", {}));

    expect(getSession).not.toHaveBeenCalled();
    expect(channel).not.toHaveBeenCalled();
  });

  it("ignores malformed payloads and warns on CHANNEL_ERROR without throwing", async () => {
    channelMock.subscribe.mockImplementation((callback: (status: string, error: Error) => void) => {
      callback("CHANNEL_ERROR", new Error("forbidden"));
      return channelMock;
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onDocChange = vi.fn();

    renderHook(() => useDocsRealtime("user-1", { onDocChange }));

    await vi.waitFor(() => expect(warn).toHaveBeenCalled());

    act(() => {
      handlerFor("docs:doc")({ payload: { action: "invalid" } });
    });

    expect(onDocChange).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
