import type { Note } from "@forge/core";

export {
  DOC_KINDS,
  DOC_STATUSES,
  type Doc,
  type DocComment,
  type DocKind,
  type DocStatus,
  type Note,
  type SharedDoc,
  type SharedProject,
  type SharedProjectDoc,
} from "@forge/core";

/** A doc as the list shows it. The text loads only when the doc opens. */
export type DocSummary = Omit<Note, "content">;

export interface NoteProject {
  id: string;
  name: string;
}

export interface ProjectShare {
  shareToken: string | null;
  sharedAt: string | null;
  sharedDocCount: number;
}
