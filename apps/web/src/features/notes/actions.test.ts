import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  revalidatePath: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  getNote: vi.fn(),
  deleteNote: vi.fn(),
  enableShare: vi.fn(),
  disableShare: vi.fn(),
  resolveComment: vi.fn(),
  deleteComment: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock("@/features/auth/server", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("./services/notes-service", () => ({
  notesService: {
    createNote: mocks.createNote,
    updateNote: mocks.updateNote,
    getNote: mocks.getNote,
    deleteNote: mocks.deleteNote,
    enableShare: mocks.enableShare,
    disableShare: mocks.disableShare,
    resolveComment: mocks.resolveComment,
    deleteComment: mocks.deleteComment,
  },
}));

import {
  createNoteAction,
  deleteCommentAction,
  deleteNoteAction,
  disableShareAction,
  enableShareAction,
  resolveCommentAction,
  updateNoteAction,
} from "./actions";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";
const noteId = "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501";
const commentId = "c1111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ id: "user-1", email: "dev@example.com" });
});

describe("notes actions", () => {
  it("rejects unauthenticated requests", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const res = await createNoteAction({
      title: "Spec 34",
      content: "# Hello",
      tags: [],
      projectId: null,
      kind: "spec",
    });

    expect(res).toEqual({ ok: false, message: "Sign in to use Docs." });
    expect(mocks.createNote).not.toHaveBeenCalled();
  });

  it("creates a spec with default draft status and revalidates /docs and project docs", async () => {
    mocks.createNote.mockResolvedValue({
      id: noteId,
      projectId,
    });

    const res = await createNoteAction({
      title: "Spec 34",
      content: "# Hello",
      tags: ["docs"],
      projectId,
      kind: "spec",
    });

    expect(res).toEqual({ ok: true, id: noteId });
    expect(mocks.createNote).toHaveBeenCalledWith({
      title: "Spec 34",
      content: "# Hello",
      tags: ["docs"],
      projectId,
      kind: "spec",
      status: "draft",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/docs");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/dev-board/${projectId}/docs`);
  });

  it("updates a doc with kind and status and revalidates both previous and new project paths", async () => {
    const prevProjectId = "11111111-1111-4111-8111-111111111111";
    mocks.updateNote.mockResolvedValue({
      id: noteId,
      projectId,
      updatedAt: "2026-12-17T10:05:00+00:00",
    });

    const res = await updateNoteAction(
      noteId,
      {
        title: "Spec 34",
        content: "# Updated",
        tags: ["docs"],
        projectId,
        kind: "spec",
        status: "approved",
      },
      prevProjectId,
      "2026-12-17T10:00:00.123456+00:00",
    );

    expect(res).toEqual({ ok: true, updatedAt: "2026-12-17T10:05:00+00:00" });
    expect(mocks.updateNote).toHaveBeenCalledWith(
      noteId,
      {
        title: "Spec 34",
        content: "# Updated",
        tags: ["docs"],
        projectId,
        kind: "spec",
        status: "approved",
      },
      "2026-12-17T10:00:00.123456+00:00",
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/docs");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/dev-board/${projectId}/docs`);
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/dev-board/${prevProjectId}/docs`);
  });

  it("returns the latest doc when the update is based on an old version", async () => {
    const latest = { id: noteId, content: "# From an agent" };
    mocks.updateNote.mockResolvedValue(null);
    mocks.getNote.mockResolvedValue(latest);

    const res = await updateNoteAction(
      noteId,
      { title: "Spec 34", content: "# Mine", tags: [], projectId: null, kind: "note" },
      null,
      "2026-12-17T10:00:00+00:00",
    );

    expect(res).toMatchObject({ ok: false, conflict: { latest } });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("deletes a doc and revalidates /docs and project docs", async () => {
    mocks.deleteNote.mockResolvedValue(undefined);

    const res = await deleteNoteAction(noteId, projectId);

    expect(res).toEqual({ ok: true });
    expect(mocks.deleteNote).toHaveBeenCalledWith(noteId);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/docs");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/dev-board/${projectId}/docs`);
  });

  it("enables and disables sharing with path revalidation", async () => {
    const token = "a".repeat(48);
    mocks.enableShare.mockResolvedValue({
      id: noteId,
      projectId,
      shareToken: token,
      sharedAt: "2026-12-17T12:00:00.000Z",
    });

    const enabled = await enableShareAction(noteId, { regenerate: true });
    expect(enabled).toEqual({
      ok: true,
      shareToken: token,
      sharedAt: "2026-12-17T12:00:00.000Z",
    });
    expect(mocks.enableShare).toHaveBeenCalledWith(noteId, { regenerate: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/docs");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/dev-board/${projectId}/docs`);
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/s/${token}`);

    const invalidOptions = await enableShareAction(noteId, null);
    expect(invalidOptions).toEqual({ ok: false, message: "Invalid share options." });

    mocks.disableShare.mockResolvedValue({
      id: noteId,
      projectId,
      shareToken: token,
      sharedAt: null,
    });
    const disabled = await disableShareAction(noteId);
    expect(disabled).toEqual({ ok: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/s/${token}`);
  });

  it("resolves, reopens, and deletes comments and revalidates shared doc path", async () => {
    const token = "a".repeat(48);
    mocks.resolveComment.mockResolvedValue({
      id: commentId,
      noteId,
      resolvedAt: "2026-12-17T12:00:00.000Z",
    });

    const resolved = await resolveCommentAction(commentId, true, projectId, token);
    expect(resolved).toEqual({ ok: true });
    expect(mocks.resolveComment).toHaveBeenCalledWith(commentId, true);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/docs");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/dev-board/${projectId}/docs`);
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/s/${token}`);

    mocks.deleteComment.mockResolvedValue(undefined);
    const deleted = await deleteCommentAction(commentId, projectId, token);
    expect(deleted).toEqual({ ok: true });
    expect(mocks.deleteComment).toHaveBeenCalledWith(commentId);
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/s/${token}`);
  });
});
