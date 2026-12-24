import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveDefaultDocStatus } from "./note-schema.js";
import { asRecord, asRows, stringField, throwIfError } from "./supabase-data.js";
import {
  DOC_KINDS,
  DOC_STATUSES,
  type DocComment,
  type DocKind,
  type DocShareOptions,
  type DocStatus,
  type Note,
  type NoteCreateInput,
  type NoteListOptions,
  type NoteUpdateInput,
  type SharedDoc,
  type SharedDocCommentInput,
} from "./types.js";

const TABLE = "notes";
const COMMENTS_TABLE = "note_comments";
const COLUMNS = "id,title,content,tags,project_id,kind,status,share_token,shared_at,comments_enabled,created_at,updated_at";
const COMMENT_COLUMNS =
  "id,note_id,author_name,body,section_id,section_title,resolved_at,created_at";

function asTags(value: unknown, context = "note row"): string[] {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== "string")) {
    throw new Error(`Invalid ${context}: tags must be a string array.`);
  }
  return value;
}

export function asNullableString(value: unknown, field: string, context = "note row"): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new Error(`Invalid ${context}: ${field} must be a string or null.`);
  }
  return value;
}

export function asDocKind(value: unknown, context = "note row"): DocKind {
  if (typeof value !== "string" || !(DOC_KINDS as readonly string[]).includes(value)) {
    throw new Error(`Invalid ${context}: kind must be one of ${DOC_KINDS.join(", ")}.`);
  }
  return value as DocKind;
}

export function asDocStatus(value: unknown, context = "note row"): DocStatus | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !(DOC_STATUSES as readonly string[]).includes(value)) {
    throw new Error(`Invalid ${context}: status must be one of ${DOC_STATUSES.join(", ")} or null.`);
  }
  return value as DocStatus;
}

function asBoolean(value: unknown, field: string, context: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`Invalid ${context}: ${field} must be a boolean.`);
  }
  return value;
}

export function generateShareToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function mapRowToNote(value: unknown): Note {
  const row = asRecord(value, "note row");

  return {
    id: stringField(row, "id", "note row"),
    title: stringField(row, "title", "note row"),
    content: stringField(row, "content", "note row"),
    tags: asTags(row.tags),
    projectId: asNullableString(row.project_id, "project_id"),
    kind: asDocKind(row.kind),
    status: asDocStatus(row.status),
    shareToken: asNullableString(row.share_token, "share_token"),
    sharedAt: asNullableString(row.shared_at, "shared_at"),
    commentsEnabled: asBoolean(row.comments_enabled, "comments_enabled", "note row"),
    createdAt: stringField(row, "created_at", "note row"),
    updatedAt: stringField(row, "updated_at", "note row"),
  };
}

export function mapRowToDocComment(value: unknown): DocComment {
  const row = asRecord(value, "doc comment row");

  return {
    id: stringField(row, "id", "doc comment row"),
    noteId: stringField(row, "note_id", "doc comment row"),
    authorName: stringField(row, "author_name", "doc comment row"),
    body: stringField(row, "body", "doc comment row"),
    sectionId: asNullableString(row.section_id, "section_id", "doc comment row"),
    sectionTitle: asNullableString(row.section_title, "section_title", "doc comment row"),
    resolvedAt: asNullableString(row.resolved_at, "resolved_at", "doc comment row"),
    createdAt: stringField(row, "created_at", "doc comment row"),
  };
}

function mapSharedDocComment(value: unknown): DocComment {
  const row = asRecord(value, "shared doc comment");

  return {
    id: stringField(row, "id", "shared doc comment"),
    noteId: stringField(row, "noteId", "shared doc comment"),
    authorName: stringField(row, "authorName", "shared doc comment"),
    body: stringField(row, "body", "shared doc comment"),
    sectionId: asNullableString(row.sectionId, "sectionId", "shared doc comment"),
    sectionTitle: asNullableString(row.sectionTitle, "sectionTitle", "shared doc comment"),
    resolvedAt: asNullableString(row.resolvedAt, "resolvedAt", "shared doc comment"),
    createdAt: stringField(row, "createdAt", "shared doc comment"),
  };
}

function mapSharedDoc(value: unknown): SharedDoc {
  const row = asRecord(value, "shared doc");
  const rawComments = asRows(row.comments ?? [], "shared doc comments");

  return {
    id: stringField(row, "id", "shared doc"),
    title: stringField(row, "title", "shared doc"),
    content: stringField(row, "content", "shared doc"),
    kind: asDocKind(row.kind, "shared doc"),
    status: asDocStatus(row.status, "shared doc"),
    tags: asTags(row.tags, "shared doc"),
    projectName: asNullableString(row.projectName, "projectName", "shared doc"),
    updatedAt: stringField(row, "updatedAt", "shared doc"),
    commentsEnabled: asBoolean(row.commentsEnabled, "commentsEnabled", "shared doc"),
    comments: rawComments.map((item) => {
      const comment = asRecord(item, "shared doc comment");
      return {
        id: stringField(comment, "id", "shared doc comment"),
        authorName: stringField(comment, "authorName", "shared doc comment"),
        body: stringField(comment, "body", "shared doc comment"),
        sectionId: asNullableString(comment.sectionId, "sectionId", "shared doc comment"),
        sectionTitle: asNullableString(comment.sectionTitle, "sectionTitle", "shared doc comment"),
        resolvedAt: asNullableString(comment.resolvedAt, "resolvedAt", "shared doc comment"),
        createdAt: stringField(comment, "createdAt", "shared doc comment"),
      };
    }),
  };
}

function quote(value: string): string {
  return `"${value.replace(/([\\"])/g, "\\$1")}"`;
}

function buildSearchFilter(q: string): string {
  const pattern = `%${q.replace(/([\\%_])/g, "\\$1")}%`;
  return [
    `title.ilike.${quote(pattern)}`,
    `content.ilike.${quote(pattern)}`,
    `tags.cs.{${quote(q.toLowerCase())}}`,
  ].join(",");
}

export type NotesServiceDeps = { client: SupabaseClient };

export function createNotesService({ client }: NotesServiceDeps) {
  async function get(id: string): Promise<Note> {
    const response = await client.from(TABLE).select(COLUMNS).eq("id", id).maybeSingle();
    throwIfError(response.error, "Failed to get note.");
    const data: unknown = response.data;
    if (data === null) throw new Error("Note not found.");
    return mapRowToNote(data);
  }

  return {
    async list(options: NoteListOptions = {}): Promise<Note[]> {
      let query = client.from(TABLE).select(COLUMNS);
      if (options.projectId !== undefined) query = query.eq("project_id", options.projectId);
      if (options.tag !== undefined) query = query.contains("tags", [options.tag.toLowerCase()]);
      if (options.kind !== undefined) query = query.eq("kind", options.kind);
      if (options.status !== undefined) query = query.eq("status", options.status);
      if (options.q !== undefined && options.q.length > 0) {
        query = query.or(buildSearchFilter(options.q));
      }
      query = query.order("updated_at", { ascending: false });
      if (options.limit !== undefined) {
        const offset = options.offset ?? 0;
        query = query.range(offset, offset + options.limit - 1);
      }
      const response = await query;
      throwIfError(response.error, "Failed to list notes.");
      const data: unknown = response.data;
      return asRows(data, "note list").map(mapRowToNote);
    },

    get,

    async create(input: NoteCreateInput): Promise<Note> {
      const kind = input.kind ?? "note";
      const status = resolveDefaultDocStatus(kind, input.status);

      const response = await client
        .from(TABLE)
        .insert([
          {
            title: input.title,
            content: input.content,
            tags: input.tags,
            project_id: input.projectId ?? null,
            kind,
            status,
          },
        ])
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to create note.");
      const data: unknown = response.data;
      return mapRowToNote(data);
    },

    async update(id: string, input: NoteUpdateInput): Promise<Note> {
      const changes: Record<string, unknown> = {};
      if (input.title !== undefined) changes.title = input.title;
      if (input.content !== undefined) changes.content = input.content;
      if (input.tags !== undefined) changes.tags = input.tags;
      if (input.projectId !== undefined) changes.project_id = input.projectId;
      if (input.kind !== undefined) changes.kind = input.kind;
      if (input.status !== undefined) changes.status = input.status;
      if (Object.keys(changes).length === 0) {
        throw new Error("Nothing to update. Provide at least one field.");
      }

      await get(id);
      const response = await client
        .from(TABLE)
        .update(changes)
        .eq("id", id)
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to update note.");
      const data: unknown = response.data;
      return mapRowToNote(data);
    },

    async delete(id: string): Promise<void> {
      await get(id);
      const response = await client.from(TABLE).delete().eq("id", id);
      throwIfError(response.error, "Failed to delete note.");
    },

    async enableShare(id: string, options: DocShareOptions = {}): Promise<Note> {
      const existing = await get(id);
      const token =
        existing.shareToken && !options.regenerate ? existing.shareToken : generateShareToken();
      const response = await client
        .from(TABLE)
        .update({
          share_token: token,
          shared_at: new Date().toISOString(),
          ...(options.commentsEnabled === undefined
            ? {}
            : { comments_enabled: options.commentsEnabled }),
        })
        .eq("id", id)
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to enable document sharing.");
      const data: unknown = response.data;
      return mapRowToNote(data);
    },

    async disableShare(id: string): Promise<Note> {
      await get(id);
      const response = await client
        .from(TABLE)
        .update({ shared_at: null })
        .eq("id", id)
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to disable document sharing.");
      const data: unknown = response.data;
      return mapRowToNote(data);
    },

    async listComments(noteId: string): Promise<DocComment[]> {
      const response = await client
        .from(COMMENTS_TABLE)
        .select(COMMENT_COLUMNS)
        .eq("note_id", noteId)
        .order("created_at", { ascending: true });
      throwIfError(response.error, "Failed to list document comments.");
      const data: unknown = response.data;
      return asRows(data, "doc comment list").map(mapRowToDocComment);
    },

    async resolveComment(commentId: string, resolved = true): Promise<DocComment> {
      const response = await client
        .from(COMMENTS_TABLE)
        .update({ resolved_at: resolved ? new Date().toISOString() : null })
        .eq("id", commentId)
        .select(COMMENT_COLUMNS)
        .single();
      throwIfError(response.error, "Failed to update comment status.");
      const data: unknown = response.data;
      return mapRowToDocComment(data);
    },

    async deleteComment(commentId: string): Promise<void> {
      const response = await client
        .from(COMMENTS_TABLE)
        .delete()
        .eq("id", commentId)
        .select("id")
        .maybeSingle();
      throwIfError(response.error, "Failed to delete comment.");
      if (!response.data) {
        throw new Error(`Comment not found: ${commentId}`);
      }
    },

    async getSharedDoc(token: string): Promise<SharedDoc | null> {
      const response = await client.rpc("get_shared_doc", { p_token: token });
      throwIfError(response.error, "Failed to load shared document.");
      const data: unknown = response.data;
      if (data === null || data === undefined) return null;
      return mapSharedDoc(data);
    },

    async addSharedDocComment(
      token: string,
      input: SharedDocCommentInput,
    ): Promise<DocComment> {
      const response = await client.rpc("add_shared_doc_comment", {
        p_token: token,
        p_author_name: input.authorName,
        p_body: input.body,
        ...(input.section
          ? { p_section_id: input.section.id, p_section_title: input.section.title }
          : {}),
      });
      throwIfError(response.error, "Failed to add comment.");
      const data: unknown = response.data;
      return mapSharedDocComment(data);
    },
  };
}

export type NotesService = ReturnType<typeof createNotesService>;
