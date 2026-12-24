import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocComment, Note } from "@forge/core";

const mocks = vi.hoisted(() => ({
  createAuthedNotesService: vi.fn(),
  list: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  enableShare: vi.fn(),
  disableShare: vi.fn(),
  listComments: vi.fn(),
  resolveComment: vi.fn(),
  deleteComment: vi.fn(),
}));

vi.mock("../../src/supabase.js", () => ({
  createAuthedNotesService: mocks.createAuthedNotesService,
}));

import { runDoc } from "../../src/commands/doc.js";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";
const docId = "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501";
const commentId = "c1111111-1111-4111-8111-111111111111";

const sampleDoc: Note = {
  id: docId,
  title: "Spec 34 Docs",
  content: "# Overview\n\nDetails.",
  tags: ["spec"],
  projectId,
  kind: "spec",
  status: "draft",
  shareToken: "a".repeat(48),
  sharedAt: "2026-12-17T12:00:00.000Z",
  commentsEnabled: true,
  createdAt: "2026-12-17T10:00:00.000Z",
  updatedAt: "2026-12-17T12:00:00.000Z",
};

const sampleComment: DocComment = {
  id: commentId,
  noteId: docId,
  authorName: "Ada Lovelace",
  body: "Looks good.",
  sectionId: "data-model",
  sectionTitle: "Data model",
  resolvedAt: null,
  createdAt: "2026-12-17T12:30:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  process.exitCode = 0;

  mocks.createAuthedNotesService.mockResolvedValue({
    list: mocks.list,
    get: mocks.get,
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
    enableShare: mocks.enableShare,
    disableShare: mocks.disableShare,
    listComments: mocks.listComments,
    resolveComment: mocks.resolveComment,
    deleteComment: mocks.deleteComment,
  });
  mocks.list.mockResolvedValue([sampleDoc]);
  mocks.get.mockResolvedValue(sampleDoc);
  mocks.create.mockResolvedValue(sampleDoc);
  mocks.update.mockResolvedValue(sampleDoc);
  mocks.delete.mockResolvedValue(undefined);
  mocks.enableShare.mockResolvedValue(sampleDoc);
  mocks.disableShare.mockResolvedValue({ ...sampleDoc, sharedAt: null });
  mocks.listComments.mockResolvedValue([sampleComment]);
  mocks.resolveComment.mockResolvedValue({
    ...sampleComment,
    resolvedAt: "2026-12-17T13:00:00.000Z",
  });
  mocks.deleteComment.mockResolvedValue(undefined);

  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = 0;
});

describe("forge-cli doc", () => {
  it("adds a spec with default draft status", async () => {
    await runDoc([
      "add",
      "--title",
      "Spec 34 Docs",
      "--content",
      "# Overview",
      "--kind",
      "spec",
      "--project-id",
      projectId,
      "--tags",
      "spec, docs",
      "--json",
    ]);

    expect(mocks.create).toHaveBeenCalledWith({
      title: "Spec 34 Docs",
      content: "# Overview",
      kind: "spec",
      status: "draft",
      projectId,
      tags: ["spec", "docs"],
    });
    expect(process.exitCode).toBe(0);
  });

  it("lists docs filtered by kind, status, project, tag and query", async () => {
    await runDoc([
      "list",
      "--kind",
      "spec",
      "--status",
      "in_review",
      "--project-id",
      projectId,
      "--tag",
      "docs",
      "--q",
      "auth",
      "--limit",
      "10",
    ]);

    expect(mocks.list).toHaveBeenCalledWith({
      kind: "spec",
      status: "in_review",
      projectId,
      tag: "docs",
      q: "auth",
      limit: 10,
    });
  });

  it("updates kind, status, and clears status or project", async () => {
    await runDoc(["update", docId, "--kind", "spec", "--status", "approved"]);
    expect(mocks.update).toHaveBeenCalledWith(docId, {
      kind: "spec",
      status: "approved",
    });

    await runDoc(["update", docId, "--clear-status", "--clear-project"]);
    expect(mocks.update).toHaveBeenLastCalledWith(docId, {
      status: null,
      projectId: null,
    });
  });

  it("enables, regenerates, and disables sharing", async () => {
    await runDoc(["share", docId, "--enable"]);
    expect(mocks.enableShare).toHaveBeenCalledWith(docId, { regenerate: false });

    await runDoc(["share", docId, "--enable", "--regenerate", "--json"]);
    expect(mocks.enableShare).toHaveBeenLastCalledWith(docId, { regenerate: true });

    await runDoc(["share", docId, "--disable"]);
    expect(mocks.disableShare).toHaveBeenCalledWith(docId);

    mocks.enableShare.mockClear();
    mocks.disableShare.mockClear();
    await runDoc(["share", docId, "--enable", "--disable"]);
    expect(mocks.enableShare).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);

    process.exitCode = 0;
    await runDoc(["share", docId, "--disable", "--regenerate"]);
    expect(mocks.disableShare).not.toHaveBeenCalled();
    expect(mocks.enableShare).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });

  it("turns reader comments on and off", async () => {
    await runDoc(["share", docId, "--enable", "--comments", "off"]);
    expect(mocks.enableShare).toHaveBeenLastCalledWith(docId, {
      regenerate: false,
      commentsEnabled: false,
    });

    mocks.enableShare.mockClear();
    await runDoc(["share", docId, "--enable", "--comments", "maybe"]);
    expect(mocks.enableShare).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);

    process.exitCode = 0;
    await runDoc(["share", docId, "--disable", "--comments", "off"]);
    expect(mocks.disableShare).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });

  it("prints the section of each comment", async () => {
    await runDoc(["comments", docId]);
    const output = vi.mocked(process.stdout.write).mock.calls.join("");
    expect(output).toContain("section:     Data model");
  });

  it("lists, resolves, reopens, and deletes doc comments", async () => {
    await runDoc(["comments", docId, "--json"]);
    expect(mocks.listComments).toHaveBeenCalledWith(docId);

    await runDoc(["comments", docId, "--resolve", commentId]);
    expect(mocks.resolveComment).toHaveBeenCalledWith(commentId, true);

    await runDoc(["comments", docId, "--reopen", commentId]);
    expect(mocks.resolveComment).toHaveBeenLastCalledWith(commentId, false);

    await runDoc(["comments", docId, "--delete", commentId]);
    expect(mocks.deleteComment).toHaveBeenCalledWith(commentId);
  });
});
