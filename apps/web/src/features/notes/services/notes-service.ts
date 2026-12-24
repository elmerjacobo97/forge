import "server-only";

import {
  DOC_KINDS,
  DOC_STATUSES,
  generateShareToken,
  type DocComment,
  type DocShareOptions,
  type Note,
} from "@forge/core";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { NoteFilters } from "../schemas/note-filters";
import type { DocSummary } from "../types";
import { buildNoteSearchFilter } from "../utils/query-filters";

const docSummaryRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  tags: z.array(z.string()),
  project_id: z.string().nullable(),
  kind: z.enum(DOC_KINDS),
  status: z.enum(DOC_STATUSES).nullable(),
  share_token: z.string().nullable(),
  shared_at: z.string().nullable(),
  comments_enabled: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

const noteRowSchema = docSummaryRowSchema.extend({ content: z.string() });

const commentRowSchema = z.object({
  id: z.string(),
  note_id: z.string(),
  author_name: z.string(),
  body: z.string(),
  section_id: z.string().nullable(),
  section_title: z.string().nullable(),
  resolved_at: z.string().nullable(),
  created_at: z.string(),
});

export type NoteInput = Pick<Note, "title" | "content" | "tags" | "projectId" | "kind" | "status">;

const docSummarySelect =
  "id,title,tags,project_id,kind,status,share_token,shared_at,comments_enabled,created_at,updated_at";
const noteSelect = `${docSummarySelect},content` as const;
const commentSelect = "id,note_id,author_name,body,section_id,section_title,resolved_at,created_at";

function toDocSummary(row: z.infer<typeof docSummaryRowSchema>): DocSummary {
  return {
    id: row.id,
    title: row.title,
    tags: row.tags,
    projectId: row.project_id,
    kind: row.kind,
    status: row.status,
    shareToken: row.share_token,
    sharedAt: row.shared_at,
    commentsEnabled: row.comments_enabled,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toNote(value: unknown): Note {
  const row = noteRowSchema.parse(value);
  return { ...toDocSummary(row), content: row.content };
}

function toComment(value: unknown): DocComment {
  const row = commentRowSchema.parse(value);
  return {
    id: row.id,
    noteId: row.note_id,
    authorName: row.author_name,
    body: row.body,
    sectionId: row.section_id,
    sectionTitle: row.section_title,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
  };
}

function toNotePayload(note: NoteInput) {
  return {
    title: note.title,
    content: note.content,
    tags: note.tags,
    project_id: note.projectId,
    kind: note.kind,
    status: note.status,
  };
}

function failure(error: { message?: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback);
}

interface DocList {
  docs: DocSummary[];
  tags: string[];
}

const noteTagsRowSchema = z.object({
  tags: z.array(z.string()),
});

export const notesService = {
  /** Every matching doc, newest first. */
  async listDocs(filters: NoteFilters): Promise<DocList> {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from("notes").select(docSummarySelect);

    if (filters.project !== "all") {
      query = query.eq("project_id", filters.project);
    }

    if (filters.kind !== "all") {
      query = query.eq("kind", filters.kind);
    }

    if (filters.status !== "all") {
      query = query.eq("status", filters.status);
    }

    if (filters.tag !== "all") {
      query = query.contains("tags", [filters.tag]);
    }

    const search = filters.q.trim();
    if (search) {
      query = query.or(buildNoteSearchFilter(search));
    }

    const [docsResult, tagsResult] = await Promise.all([
      query.order("updated_at", { ascending: false }).order("id", { ascending: false }),
      supabase.from("notes").select("tags"),
    ]);
    if (docsResult.error) throw failure(docsResult.error, "Failed to load docs.");
    if (tagsResult.error) throw failure(tagsResult.error, "Failed to load doc tags.");

    const docs = docSummaryRowSchema.array().parse(docsResult.data).map(toDocSummary);
    const tags = Array.from(
      new Set(
        noteTagsRowSchema
          .array()
          .parse(tagsResult.data)
          .flatMap((row) => row.tags),
      ),
    ).sort((a, b) => a.localeCompare(b));

    return { docs, tags };
  },

  async createNote(note: NoteInput): Promise<Note> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("notes")
      .insert([toNotePayload(note)])
      .select(noteSelect)
      .single();
    if (error) throw failure(error, "Failed to create doc.");
    return toNote(data);
  },

  async getNote(noteId: string): Promise<Note | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("notes")
      .select(noteSelect)
      .eq("id", noteId)
      .maybeSingle();
    if (error) throw failure(error, "Failed to load doc.");
    return data ? toNote(data) : null;
  },

  /** Returns null when the doc is gone or no longer at `expectedUpdatedAt`. */
  async updateNote(
    noteId: string,
    note: NoteInput,
    expectedUpdatedAt?: string,
  ): Promise<Note | null> {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from("notes").update(toNotePayload(note)).eq("id", noteId);
    if (expectedUpdatedAt) query = query.eq("updated_at", expectedUpdatedAt);

    const { data, error } = await query.select(noteSelect).maybeSingle();
    if (error) throw failure(error, "Failed to update doc.");
    return data ? toNote(data) : null;
  },

  async deleteNote(noteId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("notes").delete().eq("id", noteId);
    if (error) throw failure(error, "Failed to delete doc.");
  },

  async enableShare(noteId: string, options: DocShareOptions = {}): Promise<Note> {
    const supabase = await createSupabaseServerClient();
    const existingResult = await supabase
      .from("notes")
      .select(noteSelect)
      .eq("id", noteId)
      .maybeSingle();
    if (existingResult.error) throw failure(existingResult.error, "Failed to load doc.");
    if (!existingResult.data) throw new Error("Doc not found.");

    const existing = toNote(existingResult.data);
    const token =
      existing.shareToken && !options.regenerate ? existing.shareToken : generateShareToken();

    const { data, error } = await supabase
      .from("notes")
      .update({
        share_token: token,
        shared_at: new Date().toISOString(),
        ...(options.commentsEnabled === undefined
          ? {}
          : { comments_enabled: options.commentsEnabled }),
      })
      .eq("id", noteId)
      .select(noteSelect)
      .single();
    if (error) throw failure(error, "Failed to enable sharing.");
    return toNote(data);
  },

  async disableShare(noteId: string): Promise<Note> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("notes")
      .update({ shared_at: null })
      .eq("id", noteId)
      .select(noteSelect)
      .single();
    if (error) throw failure(error, "Failed to disable sharing.");
    return toNote(data);
  },

  async listComments(noteId: string): Promise<DocComment[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("note_comments")
      .select(commentSelect)
      .eq("note_id", noteId)
      .order("created_at", { ascending: true });
    if (error) throw failure(error, "Failed to load comments.");
    return commentRowSchema.array().parse(data).map(toComment);
  },

  async resolveComment(commentId: string, resolved: boolean): Promise<DocComment> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("note_comments")
      .update({ resolved_at: resolved ? new Date().toISOString() : null })
      .eq("id", commentId)
      .select(commentSelect)
      .single();
    if (error) throw failure(error, "Failed to update comment.");
    return toComment(data);
  },

  async deleteComment(commentId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("note_comments").delete().eq("id", commentId);
    if (error) throw failure(error, "Failed to delete comment.");
  },
};
