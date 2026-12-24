import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createNotesService, mapRowToNote } from "../../src/notes-service.js";

const row = {
  id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
  title: "Expo SDK 52",
  content: "Use `expo-router` v4.",
  tags: ["expo"],
  project_id: null,
  kind: "note",
  status: null,
  share_token: null,
  shared_at: null,
  comments_enabled: true,
  created_at: "2026-10-01T00:00:00.000Z",
  updated_at: "2026-10-02T00:00:00.000Z",
};

const note = {
  id: row.id,
  title: row.title,
  content: row.content,
  tags: row.tags,
  projectId: null,
  kind: "note" as const,
  status: null,
  shareToken: null,
  sharedAt: null,
  commentsEnabled: true,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
};

const commentRow = {
  id: "c1111111-1111-4111-8111-111111111111",
  note_id: row.id,
  author_name: "Ada Lovelace",
  body: "Looks good to me.",
  section_id: "data-model",
  section_title: "Data model",
  resolved_at: null,
  created_at: "2026-12-17T10:00:00.000Z",
};

const comment = {
  id: commentRow.id,
  noteId: commentRow.note_id,
  authorName: commentRow.author_name,
  body: commentRow.body,
  sectionId: "data-model",
  sectionTitle: "Data model",
  resolvedAt: null,
  createdAt: commentRow.created_at,
};

function createNotesClient(
  data: unknown,
  options: {
    maybeSingleData?: unknown;
    singleData?: unknown;
    rpcData?: unknown;
    rpcError?: { message: string } | null;
  } = {},
) {
  const response = { data, error: null };
  const query = {
    eq: vi.fn(),
    contains: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    select: vi.fn(),
    single: vi.fn().mockResolvedValue({ data: options.singleData ?? data, error: null }),
    maybeSingle: vi
      .fn()
      .mockResolvedValue({ data: options.maybeSingleData ?? null, error: null }),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(response).then(resolve),
  };
  for (const key of [
    "eq",
    "contains",
    "or",
    "order",
    "range",
    "insert",
    "update",
    "delete",
    "select",
  ] as const) {
    query[key].mockReturnValue(query);
  }
  const from = vi.fn(() => query);
  const rpc = vi
    .fn()
    .mockResolvedValue({ data: options.rpcData ?? null, error: options.rpcError ?? null });
  return { client: { from, rpc } as unknown as SupabaseClient, from, rpc, query };
}

describe("mapRowToNote", () => {
  it("maps a row to the shared shape including doc metadata", () => {
    expect(mapRowToNote(row)).toEqual(note);
  });

  it("maps spec kind, status, share token and project id", () => {
    const token = "a".repeat(48);
    expect(
      mapRowToNote({
        ...row,
        project_id: "p-1",
        kind: "spec",
        status: "in_review",
        share_token: token,
        shared_at: "2026-12-17T12:00:00.000Z",
      }),
    ).toEqual({
      ...note,
      projectId: "p-1",
      kind: "spec",
      status: "in_review",
      shareToken: token,
      sharedAt: "2026-12-17T12:00:00.000Z",
    });
  });

  it("rejects malformed rows", () => {
    expect(() => mapRowToNote({ ...row, tags: "expo" })).toThrow(/tags must be a string array/);
    expect(() => mapRowToNote({ ...row, project_id: 3 })).toThrow(/project_id must be a string/);
    expect(() => mapRowToNote({ ...row, kind: "invalid" })).toThrow(/kind/);
    expect(() => mapRowToNote({ ...row, status: "archived" })).toThrow(/status/);
  });
});

describe("notesService.list", () => {
  it("reads the notes table without filters and orders by updated_at DESC", async () => {
    const { client, from, query } = createNotesClient([row]);

    await expect(createNotesService({ client }).list()).resolves.toEqual([note]);
    expect(from).toHaveBeenCalledWith("notes");
    expect(query.order).toHaveBeenCalledWith("updated_at", { ascending: false });
    expect(query.eq).not.toHaveBeenCalled();
    expect(query.or).not.toHaveBeenCalled();
    expect(query.range).not.toHaveBeenCalled();
  });

  it("applies limit and offset", async () => {
    const { client, query } = createNotesClient([row]);

    await createNotesService({ client }).list({ limit: 10, offset: 10 });

    expect(query.range).toHaveBeenCalledWith(10, 19);
  });

  it("filters by project, lowercased tag, kind and status", async () => {
    const { client, query } = createNotesClient([row]);

    await createNotesService({ client }).list({
      projectId: "p-1",
      tag: "RN-0.76",
      kind: "spec",
      status: "in_review",
    });

    expect(query.eq).toHaveBeenCalledWith("project_id", "p-1");
    expect(query.contains).toHaveBeenCalledWith("tags", ["rn-0.76"]);
    expect(query.eq).toHaveBeenCalledWith("kind", "spec");
    expect(query.eq).toHaveBeenCalledWith("status", "in_review");
  });

  it("searches title, content and tags with escaped pattern", async () => {
    const { client, query } = createNotesClient([row]);

    await createNotesService({ client }).list({ q: "50%_Off" });

    expect(query.or).toHaveBeenCalledWith(
      'title.ilike."%50\\\\%\\\\_Off%",content.ilike."%50\\\\%\\\\_Off%",tags.cs.{"50%_off"}',
    );
  });
});

describe("notesService.create & update", () => {
  it("inserts kind and status when creating a spec", async () => {
    const specRow = { ...row, kind: "spec", status: "draft" };
    const { client, query } = createNotesClient(specRow, { singleData: specRow });

    const created = await createNotesService({ client }).create({
      title: "Spec 34",
      content: "# Spec",
      tags: ["docs"],
      kind: "spec",
      status: "draft",
    });

    expect(query.insert).toHaveBeenCalledWith([
      {
        title: "Spec 34",
        content: "# Spec",
        tags: ["docs"],
        project_id: null,
        kind: "spec",
        status: "draft",
      },
    ]);
    expect(created.kind).toBe("spec");
    expect(created.status).toBe("draft");
  });

  it("rejects an update without fields", async () => {
    const { client } = createNotesClient([]);

    await expect(createNotesService({ client }).update(row.id, {})).rejects.toThrow(
      /Nothing to update/,
    );
  });

  it("reports a missing note", async () => {
    const { client } = createNotesClient([]);

    await expect(createNotesService({ client }).get(row.id)).rejects.toThrow("Note not found.");
  });
});

describe("notesService.enableShare & disableShare", () => {
  it("generates a 48-char hex share token when none exists", async () => {
    const { client, query } = createNotesClient(row, {
      maybeSingleData: row,
      singleData: {
        ...row,
        share_token: "b".repeat(48),
        shared_at: "2026-12-17T12:00:00.000Z",
      },
    });

    await createNotesService({ client }).enableShare(row.id);

    const payload = query.update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload.share_token).toMatch(/^[0-9a-f]{48}$/);
    expect(typeof payload.shared_at).toBe("string");
  });

  it("reuses existing share token unless regenerate is true", async () => {
    const existingToken = "c".repeat(48);
    const sharedRow = {
      ...row,
      share_token: existingToken,
      shared_at: null,
    };
    const { client, query } = createNotesClient(sharedRow, {
      maybeSingleData: sharedRow,
      singleData: { ...sharedRow, shared_at: "2026-12-17T12:00:00.000Z" },
    });

    await createNotesService({ client }).enableShare(row.id);
    const reusePayload = query.update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(reusePayload.share_token).toBe(existingToken);

    await createNotesService({ client }).enableShare(row.id, { regenerate: true });
    const regenPayload = query.update.mock.calls[1]?.[0] as Record<string, unknown>;
    expect(regenPayload.share_token).toMatch(/^[0-9a-f]{48}$/);
    expect(regenPayload.share_token).not.toBe(existingToken);
  });

  it("changes comments only when asked", async () => {
    const { client, query } = createNotesClient(row, { maybeSingleData: row, singleData: row });
    const service = createNotesService({ client });

    await service.enableShare(row.id);
    expect(query.update.mock.calls[0]?.[0]).not.toHaveProperty("comments_enabled");

    await service.enableShare(row.id, { commentsEnabled: false });
    expect(query.update.mock.calls[1]?.[0]).toMatchObject({ comments_enabled: false });
  });

  it("sets shared_at to null when disabling share", async () => {
    const { client, query } = createNotesClient(row, {
      maybeSingleData: { ...row, share_token: "a".repeat(48), shared_at: "2026-12-17T12:00:00.000Z" },
      singleData: { ...row, share_token: "a".repeat(48), shared_at: null },
    });

    const disabled = await createNotesService({ client }).disableShare(row.id);
    expect(query.update).toHaveBeenCalledWith({ shared_at: null });
    expect(disabled.sharedAt).toBeNull();
  });
});

describe("notesService comments & public RPCs", () => {
  it("lists comments ordered by created_at ASC", async () => {
    const { client, from, query } = createNotesClient([commentRow]);

    await expect(createNotesService({ client }).listComments(row.id)).resolves.toEqual([comment]);
    expect(from).toHaveBeenCalledWith("note_comments");
    expect(query.eq).toHaveBeenCalledWith("note_id", row.id);
    expect(query.order).toHaveBeenCalledWith("created_at", { ascending: true });
  });

  it("resolves and reopens a comment", async () => {
    const resolvedRow = { ...commentRow, resolved_at: "2026-12-17T13:00:00.000Z" };
    const { client, query } = createNotesClient(resolvedRow, { singleData: resolvedRow });

    const resolved = await createNotesService({ client }).resolveComment(commentRow.id, true);
    const resolvePayload = query.update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(typeof resolvePayload.resolved_at).toBe("string");
    expect(resolved.resolvedAt).toBe(resolvedRow.resolved_at);

    await createNotesService({ client }).resolveComment(commentRow.id, false);
    expect(query.update).toHaveBeenLastCalledWith({ resolved_at: null });
  });

  it("deletes a comment by id and throws when not found", async () => {
    const { client, from, query } = createNotesClient(null, {
      maybeSingleData: { id: commentRow.id },
    });

    await createNotesService({ client }).deleteComment(commentRow.id);
    expect(from).toHaveBeenCalledWith("note_comments");
    expect(query.delete).toHaveBeenCalled();
    expect(query.eq).toHaveBeenCalledWith("id", commentRow.id);

    const missing = createNotesClient(null, { maybeSingleData: null });
    await expect(
      createNotesService({ client: missing.client }).deleteComment("missing-id"),
    ).rejects.toThrow("Comment not found: missing-id");
  });

  it("loads a shared doc via get_shared_doc RPC and handles null", async () => {
    const token = "d".repeat(48);
    const sharedPayload = {
      id: row.id,
      title: row.title,
      content: row.content,
      kind: "spec",
      status: "in_review",
      tags: ["expo"],
      projectName: "Forge",
      updatedAt: row.updated_at,
      commentsEnabled: true,
      comments: [
        {
          id: commentRow.id,
          authorName: commentRow.author_name,
          body: commentRow.body,
          sectionId: "data-model",
          sectionTitle: "Data model",
          resolvedAt: null,
          createdAt: commentRow.created_at,
        },
      ],
    };
    const { client, rpc } = createNotesClient(null, { rpcData: sharedPayload });

    await expect(createNotesService({ client }).getSharedDoc(token)).resolves.toEqual(
      sharedPayload,
    );
    expect(rpc).toHaveBeenCalledWith("get_shared_doc", { p_token: token });

    const missing = createNotesClient(null, { rpcData: null });
    await expect(createNotesService({ client: missing.client }).getSharedDoc(token)).resolves.toBeNull();
  });

  it("adds a public comment via add_shared_doc_comment RPC", async () => {
    const token = "e".repeat(48);
    const { client, rpc } = createNotesClient(null, { rpcData: comment });

    await expect(
      createNotesService({ client }).addSharedDocComment(token, {
        authorName: "Ada Lovelace",
        body: "Looks good to me.",
      }),
    ).resolves.toEqual(comment);
    expect(rpc).toHaveBeenCalledWith("add_shared_doc_comment", {
      p_token: token,
      p_author_name: "Ada Lovelace",
      p_body: "Looks good to me.",
    });
  });

  it("sends the section when the comment is about one", async () => {
    const { client, rpc } = createNotesClient(null, { rpcData: comment });

    await createNotesService({ client }).addSharedDocComment("e".repeat(48), {
      authorName: "Ada Lovelace",
      body: "Rename this table.",
      section: { id: "data-model", title: "Data model" },
    });

    expect(rpc).toHaveBeenCalledWith(
      "add_shared_doc_comment",
      expect.objectContaining({ p_section_id: "data-model", p_section_title: "Data model" }),
    );
  });
});
