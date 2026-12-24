import { z } from "zod";

import { DOC_KINDS, DOC_STATUSES, type DocComment, type DocKind, type DocStatus } from "../types";

export const DOC_EVENT = "docs:doc";
export const DOC_COMMENT_EVENT = "docs:comment";

export type DocsRealtimeAction = "insert" | "update" | "delete";

export interface DocRealtimeSummary {
  id: string;
  projectId: string | null;
  title: string;
  kind: DocKind;
  status: DocStatus | null;
  updatedAt: string;
}

export interface DocChange {
  action: DocsRealtimeAction;
  doc: DocRealtimeSummary;
}

export interface DocCommentChange {
  action: DocsRealtimeAction;
  comment: DocComment;
}

const docSummaryRowSchema = z.object({
  id: z.string(),
  project_id: z.string().nullable(),
  title: z.string(),
  kind: z.enum(DOC_KINDS),
  status: z.enum(DOC_STATUSES).nullable(),
  updated_at: z.string(),
});

const docCommentRowSchema = z.object({
  id: z.string(),
  note_id: z.string(),
  author_name: z.string(),
  body: z.string(),
  section_id: z.string().nullable(),
  section_title: z.string().nullable(),
  resolved_at: z.string().nullable(),
  created_at: z.string(),
});

const docChangeSchema = z.object({
  action: z.enum(["insert", "update", "delete"]),
  doc: docSummaryRowSchema,
});

const docCommentChangeSchema = z.object({
  action: z.enum(["insert", "update", "delete"]),
  comment: docCommentRowSchema,
});

export function parseDocChange(payload: unknown): DocChange | null {
  const parsed = docChangeSchema.safeParse(payload);
  if (!parsed.success) return null;

  const { doc } = parsed.data;
  return {
    action: parsed.data.action,
    doc: {
      id: doc.id,
      projectId: doc.project_id,
      title: doc.title,
      kind: doc.kind,
      status: doc.status,
      updatedAt: doc.updated_at,
    },
  };
}

export function parseDocCommentChange(payload: unknown): DocCommentChange | null {
  const parsed = docCommentChangeSchema.safeParse(payload);
  if (!parsed.success) return null;

  const { comment } = parsed.data;
  return {
    action: parsed.data.action,
    comment: {
      id: comment.id,
      noteId: comment.note_id,
      authorName: comment.author_name,
      body: comment.body,
      sectionId: comment.section_id,
      sectionTitle: comment.section_title,
      resolvedAt: comment.resolved_at,
      createdAt: comment.created_at,
    },
  };
}
