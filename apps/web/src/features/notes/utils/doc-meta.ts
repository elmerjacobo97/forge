import type { NoteFilters } from "../schemas/note-filters";
import type { DocKind, DocStatus } from "../types";

export const DOC_KIND_LABELS: Record<DocKind, string> = {
  note: "Note",
  spec: "Spec",
  meeting: "Meeting",
  decision: "Decision",
};

export const DOC_STATUS_LABELS: Record<DocStatus, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
};

export const DOC_KIND_BADGE_CLASSES: Record<DocKind, string> = {
  note: "bg-secondary text-secondary-foreground",
  spec: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
  meeting: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30",
  decision: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
};

export const DOC_STATUS_BADGE_CLASSES: Record<DocStatus, string> = {
  draft: "bg-muted text-muted-foreground border-border",
  in_review: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  approved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
};

export const EMPTY_DOC_FILTERS = {
  kind: "all",
  status: "all",
  project: "all",
  tag: "all",
} as const satisfies Partial<NoteFilters>;

/** The project does not count when the page already belongs to it. */
export function countActiveDocFilters(filters: NoteFilters, lockedProjectId?: string): number {
  const { kind, status, project, tag } = filters;
  return [kind, status, lockedProjectId ? "all" : project, tag].filter((value) => value !== "all")
    .length;
}

export function buildDocsQuery(filters: NoteFilters, overrides: Partial<NoteFilters> = {}): string {
  const merged = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (merged.q) params.set("q", merged.q);
  if (merged.tag !== "all") params.set("tag", merged.tag);
  if (merged.project !== "all") params.set("project", merged.project);
  if (merged.kind !== "all") params.set("kind", merged.kind);
  if (merged.status !== "all") params.set("status", merged.status);
  if (merged.doc) params.set("doc", merged.doc);
  return params.toString();
}
