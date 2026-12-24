import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  addSharedDocComment: vi.fn(),
  getSharedDoc: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock("./services/shared-doc-service", () => ({
  sharedDocService: {
    addSharedDocComment: mocks.addSharedDocComment,
    getSharedDoc: mocks.getSharedDoc,
  },
}));

import { addPublicDocCommentAction } from "./share-actions";

const validToken = "a".repeat(48);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("addPublicDocCommentAction", () => {
  it("rejects malformed share tokens without calling the service", async () => {
    const res = await addPublicDocCommentAction("short-token", {
      authorName: "Ada Lovelace",
      body: "Looks good!",
    });

    expect(res.ok).toBe(false);
    expect(mocks.addSharedDocComment).not.toHaveBeenCalled();
  });

  it("rejects short authorName or empty body without calling the service", async () => {
    const shortName = await addPublicDocCommentAction(validToken, {
      authorName: "A",
      body: "Looks good!",
    });
    expect(shortName).toEqual({
      ok: false,
      message: "Author name must be at least 2 characters.",
    });

    const emptyBody = await addPublicDocCommentAction(validToken, {
      authorName: "Ada Lovelace",
      body: "   ",
    });
    expect(emptyBody).toEqual({
      ok: false,
      message: "Comment body is required.",
    });
    expect(mocks.addSharedDocComment).not.toHaveBeenCalled();
  });

  it("submits a valid comment and revalidates /s/[token]", async () => {
    const created = {
      id: "c1111111-1111-4111-8111-111111111111",
      noteId: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
      authorName: "Ada Lovelace",
      body: "Approved from my side.",
      sectionId: null,
      sectionTitle: null,
      resolvedAt: null,
      createdAt: "2026-12-17T14:00:00.000Z",
    };
    mocks.addSharedDocComment.mockResolvedValue(created);

    const res = await addPublicDocCommentAction(validToken, {
      authorName: "  Ada Lovelace ",
      body: "  Approved from my side. ",
    });

    expect(res).toEqual({ ok: true, comment: created });
    expect(mocks.addSharedDocComment).toHaveBeenCalledWith(validToken, {
      authorName: "Ada Lovelace",
      body: "Approved from my side.",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/s/${validToken}`);
  });

  it("takes the section title from the doc", async () => {
    mocks.getSharedDoc.mockResolvedValue({ content: "# Overview\n\n## Data **model**" });
    mocks.addSharedDocComment.mockResolvedValue({});

    const res = await addPublicDocCommentAction(validToken, {
      authorName: "Ada Lovelace",
      body: "Rename this table.",
      sectionId: "data-model",
    });

    expect(res.ok).toBe(true);
    expect(mocks.addSharedDocComment).toHaveBeenCalledWith(validToken, {
      authorName: "Ada Lovelace",
      body: "Rename this table.",
      section: { id: "data-model", title: "Data model" },
    });
  });

  it("rejects a section that is no longer in the doc", async () => {
    mocks.getSharedDoc.mockResolvedValue({ content: "# Overview" });

    const res = await addPublicDocCommentAction(validToken, {
      authorName: "Ada Lovelace",
      body: "Rename this table.",
      sectionId: "data-model",
    });

    expect(res).toEqual({
      ok: false,
      message: "This section changed. Reload the page and try again.",
    });
    expect(mocks.addSharedDocComment).not.toHaveBeenCalled();
  });

  it("returns a clear error when the token is revoked or not found", async () => {
    mocks.addSharedDocComment.mockRejectedValue(new Error("Shared document not found."));

    const res = await addPublicDocCommentAction(validToken, {
      authorName: "Ada Lovelace",
      body: "Still open?",
    });

    expect(res).toEqual({ ok: false, message: "Shared document not found." });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
