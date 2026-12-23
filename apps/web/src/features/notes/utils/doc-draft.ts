import { tagsFromString } from "@/lib/tags";
import { NO_STATUS, contentSchema, noteInputSchema, titleSchema } from "../schemas/note-schema";
import type { DocKind, DocStatus, Note } from "../types";
import { projectIdFromValue, projectValueFromId } from "./note-form";

/** Raw form state, exactly as typed. */
export interface DocDraft {
  title: string;
  content: string;
  kind: DocKind;
  status: string;
  projectId: string;
  tagsString: string;
}

/** Normalized fields, as the server stores them. */
export type DocValues = Pick<Note, "title" | "content" | "tags" | "projectId" | "kind" | "status">;

export function draftFromDoc(doc: DocValues): DocDraft {
  return {
    title: doc.title,
    content: doc.content,
    kind: doc.kind,
    status: doc.status ?? NO_STATUS,
    projectId: projectValueFromId(doc.projectId),
    tagsString: doc.tags.join(", "),
  };
}

export function valuesFromDoc(doc: DocValues): DocValues {
  const { title, content, tags, projectId, kind, status } = doc;
  return { title, content, tags, projectId, kind, status };
}

export function valuesFromDraft(draft: DocDraft): DocValues {
  return {
    title: draft.title.trim(),
    content: draft.content,
    tags: tagsFromString(draft.tagsString),
    projectId: projectIdFromValue(draft.projectId),
    kind: draft.kind,
    status: draft.status === NO_STATUS ? null : (draft.status as DocStatus),
  };
}

export function areDocValuesEqual(a: DocValues, b: DocValues): boolean {
  return (
    a.title === b.title &&
    a.content === b.content &&
    a.kind === b.kind &&
    a.status === b.status &&
    a.projectId === b.projectId &&
    a.tags.join(",") === b.tags.join(",")
  );
}

export function docValuesIssue(values: DocValues): string | null {
  const parsed = noteInputSchema.safeParse(values);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Invalid doc.");
}

/** Replaces fields the server would reject with their last saved value. */
export function withSavableFields(values: DocValues, saved: DocValues): DocValues {
  return {
    ...values,
    title: titleSchema.safeParse(values.title).success ? values.title : saved.title,
    content: contentSchema.safeParse(values.content).success ? values.content : saved.content,
  };
}
