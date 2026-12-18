import { z } from "zod";
import { formatZodError, normalizeTags } from "./schema-utils.js";
import {
  DOC_KINDS,
  DOC_STATUSES,
  type DocKind,
  type DocStatus,
  type NoteCreateInput,
  type NoteUpdateInput,
} from "./types.js";

const titleSchema = z
  .string({ error: "Title is required (--title)." })
  .min(2, "Title must be at least 2 characters.")
  .max(200, "Title must be at most 200 characters.");

const contentSchema = z
  .string({ error: "Content is required (--content)." })
  .min(1, "Content is required.")
  .max(100000, "Content must be at most 100000 characters.");

const tagsSchema = z.array(z.string({ error: "Tags must be an array of strings." }));

const projectIdSchema = z.uuid("Project id must be a valid UUID.").nullable();

export const docKindSchema = z.enum(DOC_KINDS, {
  error: `Kind must be one of: ${DOC_KINDS.join(", ")}.`,
});

export const docStatusSchema = z.enum(DOC_STATUSES, {
  error: `Status must be one of: ${DOC_STATUSES.join(", ")}.`,
});

export const noteCreateSchema = z.object({
  title: titleSchema,
  content: contentSchema,
  tags: tagsSchema.default([]).transform(normalizeTags),
  projectId: projectIdSchema.optional(),
  kind: docKindSchema.default("note"),
  status: docStatusSchema.nullable().optional(),
});

export const noteUpdateSchema = z
  .object({
    title: titleSchema.optional(),
    content: contentSchema.optional(),
    tags: tagsSchema.transform(normalizeTags).optional(),
    projectId: projectIdSchema.optional(),
    kind: docKindSchema.optional(),
    status: docStatusSchema.nullable().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update.",
  });

export const noteCommentCreateSchema = z.object({
  authorName: z
    .string({ error: "Author name is required." })
    .trim()
    .min(2, "Author name must be at least 2 characters.")
    .max(80, "Author name must be at most 80 characters."),
  body: z
    .string({ error: "Comment body is required." })
    .trim()
    .min(1, "Comment body is required.")
    .max(4000, "Comment body must be at most 4000 characters."),
});

export const shareTokenSchema = z
  .string({ error: "Share token is required." })
  .regex(/^[0-9a-f]{32,64}$/, "Share token must be 32 to 64 lowercase hex characters.");

export function resolveDefaultDocStatus(
  kind: DocKind,
  status: DocStatus | null | undefined,
): DocStatus | null {
  return status === undefined ? (kind === "spec" ? "draft" : null) : status;
}

export function parseNoteCreateInput(value: unknown): NoteCreateInput | { error: string } {
  const parsed = noteCreateSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  const { data } = parsed;
  return {
    ...data,
    status: resolveDefaultDocStatus(data.kind, data.status),
  };
}

export function parseNoteUpdateInput(value: unknown): NoteUpdateInput | { error: string } {
  const parsed = noteUpdateSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}
