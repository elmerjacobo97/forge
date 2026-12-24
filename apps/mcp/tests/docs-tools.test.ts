import { docForgeUrl, docShareUrl, projectShareUrl } from "@forge/core";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createDocInput,
  createNoteInput,
  docIdInput,
  listDocCommentsInput,
  listDocsInput,
  listNotesInput,
  noteIdInput,
  resolveDocCommentInput,
  shareDocInput,
  updateDocInput,
  updateNoteInput,
} from "../src/tool-schemas.js";
import { createToolHandlers } from "../src/tools.js";
import { asForgeServices, createMockServices, docComment, note, project } from "./helpers/mock-services.js";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";
const commentId = "c1111111-1111-4111-8111-111111111111";

describe("doc tool schemas and note alias parity", () => {
  it("reuses the exact same schemas between doc and note tools", () => {
    expect(listDocsInput).toBe(listNotesInput);
    expect(docIdInput).toBe(noteIdInput);
    expect(createDocInput).toBe(createNoteInput);
    expect(updateDocInput).toBe(updateNoteInput);
  });

  it("validates kind and status filters and share/comment inputs", () => {
    expect(
      listDocsInput.safeParse({ kind: "spec", status: "in_review", projectId }).success,
    ).toBe(true);
    expect(listDocsInput.safeParse({ kind: "wiki" }).success).toBe(false);

    expect(
      shareDocInput.safeParse({ noteId: "n1", enabled: true, regenerate: true }).success,
    ).toBe(true);
    expect(
      shareDocInput.safeParse({ noteId: "n1", enabled: false, regenerate: true }).success,
    ).toBe(false);
    expect(shareDocInput.safeParse({ noteId: "n1" }).success).toBe(false);
    expect(
      shareDocInput.safeParse({ noteId: "n1", enabled: true, commentsEnabled: false }).success,
    ).toBe(true);
    expect(
      shareDocInput.safeParse({ noteId: "n1", enabled: false, commentsEnabled: false }).success,
    ).toBe(false);

    expect(z.object(listDocCommentsInput).safeParse({ noteId: "n1" }).success).toBe(true);

    const parsedResolve = z.object(resolveDocCommentInput).safeParse({ commentId });
    expect(parsedResolve.success).toBe(true);
    if (parsedResolve.success) {
      expect(parsedResolve.data).toEqual({ commentId, resolved: true });
    }
    expect(z.object(resolveDocCommentInput).safeParse({ commentId: "bad" }).success).toBe(false);
  });
});

describe("doc tool handlers", () => {
  it("forwards listDocs, getDoc, createDoc, updateDoc, deleteDoc identically to note aliases", async () => {
    const services = createMockServices();
    const spec = note("n1", { kind: "spec", status: "draft", projectId });
    services.notes.list.mockResolvedValue([spec]);
    services.notes.get.mockResolvedValue(spec);
    services.notes.create.mockResolvedValue(spec);
    services.notes.update.mockResolvedValue(spec);
    services.notes.delete.mockResolvedValue(undefined);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.listDocs({ kind: "spec", status: "draft" })).resolves.toEqual([spec]);
    await expect(handlers.listNotes({ kind: "spec", status: "draft" })).resolves.toEqual([spec]);
    expect(services.notes.list).toHaveBeenCalledTimes(2);

    const specWithUrl = { ...spec, forgeUrl: docForgeUrl(spec) };
    await expect(handlers.getDoc({ noteId: "n1" })).resolves.toEqual(specWithUrl);
    await expect(handlers.getNote({ noteId: "n1" })).resolves.toEqual(specWithUrl);

    const createPayload = {
      title: "Spec 34",
      content: "# Overview",
      tags: ["spec"],
      kind: "spec" as const,
      status: "draft" as const,
      projectId,
    };
    await expect(handlers.createDoc(createPayload)).resolves.toEqual(specWithUrl);
    await expect(handlers.createNote(createPayload)).resolves.toEqual(specWithUrl);

    await expect(handlers.updateDoc({ noteId: "n1", status: "approved" })).resolves.toEqual(
      specWithUrl,
    );
    await expect(handlers.updateNote({ noteId: "n1", status: "approved" })).resolves.toEqual(
      specWithUrl,
    );

    await expect(handlers.deleteDoc({ noteId: "n1" })).resolves.toEqual({ id: "n1" });
    await expect(handlers.deleteNote({ noteId: "n1" })).resolves.toEqual({ id: "n1" });
  });

  it("enables, regenerates, and disables sharing via shareDoc", async () => {
    const services = createMockServices();
    const shared = note("n1", {
      shareToken: "a".repeat(48),
      sharedAt: "2026-12-17T12:00:00.000Z",
    });
    const unshared = note("n1", { shareToken: "a".repeat(48), sharedAt: null });
    services.notes.enableShare.mockResolvedValue(shared);
    services.notes.disableShare.mockResolvedValue(unshared);
    const handlers = createToolHandlers(asForgeServices(services));

    const sharedWithUrls = {
      ...shared,
      forgeUrl: docForgeUrl(shared),
      shareUrl: docShareUrl(shared),
    };
    const unsharedWithUrl = { ...unshared, forgeUrl: docForgeUrl(unshared) };

    await expect(handlers.shareDoc({ noteId: "n1", enabled: true })).resolves.toEqual(
      sharedWithUrls,
    );
    expect(services.notes.enableShare).toHaveBeenCalledWith("n1", { regenerate: undefined });

    await handlers.shareDoc({ noteId: "n1", enabled: true, commentsEnabled: false });
    expect(services.notes.enableShare).toHaveBeenLastCalledWith("n1", { commentsEnabled: false });

    await expect(
      handlers.shareDoc({ noteId: "n1", enabled: true, regenerate: true }),
    ).resolves.toEqual(sharedWithUrls);
    expect(services.notes.enableShare).toHaveBeenLastCalledWith("n1", { regenerate: true });

    await expect(handlers.shareDoc({ noteId: "n1", enabled: false })).resolves.toEqual(
      unsharedWithUrl,
    );
    expect(services.notes.disableShare).toHaveBeenCalledWith("n1");
  });

  it("enables and disables the project link via shareProject", async () => {
    const services = createMockServices();
    const shared = {
      ...project("p1"),
      shareToken: "a".repeat(48),
      sharedAt: "2026-12-17T12:00:00.000Z",
    };
    services.projects.enableShare.mockResolvedValue(shared);
    services.projects.disableShare.mockResolvedValue({ ...shared, sharedAt: null });
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.shareProject({ projectId: "p1", enabled: true })).resolves.toMatchObject({
      shareUrl: projectShareUrl(shared),
    });
    await expect(
      handlers.shareProject({ projectId: "p1", enabled: false }),
    ).resolves.not.toHaveProperty("shareUrl");
    expect(services.projects.disableShare).toHaveBeenCalledWith("p1");
  });

  it("lists and resolves/reopens doc comments", async () => {
    const services = createMockServices();
    const comment = docComment(commentId);
    const resolved = docComment(commentId, { resolvedAt: "2026-12-17T13:00:00.000Z" });
    services.notes.listComments.mockResolvedValue([comment]);
    services.notes.resolveComment.mockResolvedValueOnce(resolved).mockResolvedValueOnce(comment);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.listDocComments({ noteId: "n1" })).resolves.toEqual([comment]);
    expect(services.notes.listComments).toHaveBeenCalledWith("n1");

    await expect(handlers.resolveDocComment({ commentId })).resolves.toEqual(resolved);
    expect(services.notes.resolveComment).toHaveBeenCalledWith(commentId, true);

    await expect(handlers.resolveDocComment({ commentId, resolved: false })).resolves.toEqual(
      comment,
    );
    expect(services.notes.resolveComment).toHaveBeenLastCalledWith(commentId, false);
  });
});
