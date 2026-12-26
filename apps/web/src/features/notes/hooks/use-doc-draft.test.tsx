// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  updateNoteAction: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("../actions", () => ({ updateNoteAction: mocks.updateNoteAction }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));

import type { Note } from "../types";
import { useDocDraft } from "./use-doc-draft";

const doc: Note = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Release plan",
  content: "First version",
  tags: ["plan"],
  projectId: null,
  kind: "note",
  status: null,
  shareToken: null,
  sharedAt: null,
  commentsEnabled: true,
  createdAt: "2026-12-10T10:00:00.000Z",
  updatedAt: "2026-12-10T10:00:00.000Z",
};
const SAVED_AT = "2026-12-10T10:05:00.000Z";
const LATER = "2026-12-10T10:06:00.000Z";

function renderDraft() {
  return renderHook(({ current, isBeingDeleted }) => useDocDraft(current, { isBeingDeleted }), {
    initialProps: { current: doc, isBeingDeleted: false },
  });
}

type DraftHook = ReturnType<typeof renderDraft>["result"];

async function save(result: DraftHook) {
  await act(async () => result.current.save());
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.updateNoteAction.mockResolvedValue({ ok: true, updatedAt: SAVED_AT });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useDocDraft", () => {
  it("saves only on demand, sends the version it was based on, and confirms with a toast", async () => {
    const { result } = renderDraft();

    act(() => result.current.updateDraft({ content: "Second" }));
    act(() => result.current.updateDraft({ content: "Second version" }));
    await act(async () => vi.runAllTimersAsync());
    expect(result.current.isDirty).toBe(true);
    expect(mocks.updateNoteAction).not.toHaveBeenCalled();
    await save(result);

    expect(mocks.updateNoteAction).toHaveBeenCalledTimes(1);
    expect(mocks.updateNoteAction).toHaveBeenCalledWith(
      doc.id,
      expect.objectContaining({ content: "Second version" }),
      null,
      doc.updatedAt,
    );
    expect(result.current.isDirty).toBe(false);
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Doc saved.");
  });

  it("chains the next save on the version returned by the previous one", async () => {
    const { result } = renderDraft();

    act(() => result.current.updateDraft({ content: "Second version" }));
    await save(result);
    act(() => result.current.updateDraft({ content: "Third version" }));
    await save(result);

    expect(mocks.updateNoteAction.mock.lastCall?.[3]).toBe(SAVED_AT);
  });

  it("saves pending text when the editor unmounts", async () => {
    const { result, unmount } = renderDraft();

    act(() => result.current.updateDraft({ content: "Typed right before leaving" }));
    unmount();
    await vi.advanceTimersByTimeAsync(0);

    expect(mocks.updateNoteAction).toHaveBeenCalledTimes(1);
    expect(mocks.updateNoteAction.mock.lastCall?.[1].content).toBe("Typed right before leaving");
  });

  it("waits for a running save before sending the last edits on unmount", async () => {
    let finishSave: (value: unknown) => void = () => {};
    mocks.updateNoteAction.mockReturnValueOnce(new Promise((resolve) => (finishSave = resolve)));
    const { result, unmount } = renderDraft();

    act(() => result.current.updateDraft({ content: "Second version" }));
    act(() => void result.current.save());
    act(() => result.current.updateDraft({ content: "Third version" }));
    unmount();
    expect(mocks.updateNoteAction).toHaveBeenCalledTimes(1);

    finishSave({ ok: true, updatedAt: SAVED_AT });
    await vi.advanceTimersByTimeAsync(0);

    expect(mocks.updateNoteAction).toHaveBeenCalledTimes(2);
    expect(mocks.updateNoteAction.mock.lastCall?.[1].content).toBe("Third version");
    expect(mocks.updateNoteAction.mock.lastCall?.[3]).toBe(SAVED_AT);
  });

  it("offers the text when the save on unmount fails", async () => {
    mocks.updateNoteAction.mockRejectedValue(new Error("offline"));
    const { result, unmount } = renderDraft();

    act(() => result.current.updateDraft({ content: "Precious text" }));
    unmount();
    await vi.advanceTimersByTimeAsync(0);

    expect(mocks.toastError).toHaveBeenCalledWith(
      '"Release plan" was not saved',
      expect.objectContaining({ action: expect.objectContaining({ label: "Copy my text" }) }),
    );
  });

  it("does not save a doc that is being deleted", async () => {
    const { result, rerender, unmount } = renderDraft();

    act(() => result.current.updateDraft({ content: "Edited" }));
    rerender({ current: doc, isBeingDeleted: true });
    unmount();
    await vi.advanceTimersByTimeAsync(0);

    expect(mocks.updateNoteAction).not.toHaveBeenCalled();
  });

  it("holds an invalid title but still saves the valid fields on unmount", async () => {
    const { result, unmount } = renderDraft();

    act(() => result.current.updateDraft({ title: "R", content: "Second version" }));
    await save(result);
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
    expect(mocks.updateNoteAction).not.toHaveBeenCalled();

    unmount();
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.updateNoteAction.mock.lastCall?.[1]).toMatchObject({
      title: doc.title,
      content: "Second version",
    });
  });

  it("keeps the edits after a failed save so it can be tried again", async () => {
    mocks.updateNoteAction.mockResolvedValueOnce({ ok: false, message: "Server is down." });
    const { result } = renderDraft();

    act(() => result.current.updateDraft({ content: "Second version" }));
    await save(result);
    expect(mocks.toastError).toHaveBeenCalledWith("Server is down.");
    expect(result.current.isDirty).toBe(true);

    await save(result);
    expect(result.current.isDirty).toBe(false);
  });

  it("keeps the raw text when a refresh brings back what was just saved", async () => {
    const { result, rerender } = renderDraft();

    act(() => result.current.updateDraft({ title: "Release plan v2 ", tagsString: "plan, " }));
    await save(result);
    rerender({
      current: { ...doc, title: "Release plan v2", updatedAt: SAVED_AT },
      isBeingDeleted: false,
    });

    expect(result.current.draft.title).toBe("Release plan v2 ");
    expect(result.current.draft.tagsString).toBe("plan, ");
    expect(result.current.isDirty).toBe(false);
  });

  it("ignores a refresh older than the last save", async () => {
    const { result, rerender } = renderDraft();

    act(() => result.current.updateDraft({ content: "Second version" }));
    await save(result);
    rerender({ current: { ...doc }, isBeingDeleted: false });

    expect(result.current.draft.content).toBe("Second version");
  });

  it("pauses on a remote edit and never overwrites it without asking", async () => {
    const remoteDoc = { ...doc, content: "Agent version", updatedAt: LATER };
    const { result, rerender } = renderDraft();

    act(() => result.current.updateDraft({ content: "My version" }));
    rerender({ current: remoteDoc, isBeingDeleted: false });
    await save(result);
    expect(result.current.hasConflict).toBe(true);
    expect(mocks.updateNoteAction).not.toHaveBeenCalled();

    act(() => result.current.keepMine());
    await save(result);
    expect(mocks.updateNoteAction.mock.lastCall?.[1].content).toBe("My version");
    expect(mocks.updateNoteAction.mock.lastCall?.[3]).toBe(LATER);
  });

  it("loads the latest version after a conflict found by the server", async () => {
    const remoteDoc = { ...doc, content: "Agent version", updatedAt: LATER };
    mocks.updateNoteAction.mockResolvedValueOnce({
      ok: false,
      message: "This doc changed somewhere else.",
      conflict: { latest: remoteDoc },
    });
    const { result } = renderDraft();

    act(() => result.current.updateDraft({ content: "My version" }));
    await save(result);
    expect(result.current.hasConflict).toBe(true);

    act(() => result.current.loadLatest());
    expect(result.current.draft.content).toBe("Agent version");
    expect(result.current.isDirty).toBe(false);
  });

  it("saves on top of a version that only changed its share link", async () => {
    mocks.updateNoteAction.mockResolvedValueOnce({
      ok: false,
      message: "This doc changed somewhere else.",
      conflict: { latest: { ...doc, shareToken: "a".repeat(48), updatedAt: LATER } },
    });
    const { result } = renderDraft();

    act(() => result.current.updateDraft({ content: "My version" }));
    await save(result);

    expect(mocks.updateNoteAction.mock.lastCall?.[3]).toBe(LATER);
    expect(result.current.isDirty).toBe(false);
  });
});
