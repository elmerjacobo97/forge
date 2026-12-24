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

export interface NoteProject {
  id: string;
  name: string;
}

export interface ProjectShare {
  shareToken: string | null;
  sharedAt: string | null;
  sharedDocCount: number;
}
