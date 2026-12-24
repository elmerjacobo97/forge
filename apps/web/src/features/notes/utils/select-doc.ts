import "server-only";

import { notesService } from "../services/notes-service";
import type { DocComment, DocSummary, Note } from "../types";

interface SelectDocOptions {
  docId: string | undefined;
  docs: DocSummary[];
  /** When set, a linked doc from another project is ignored. */
  projectId?: string;
}

interface SelectedDoc {
  selectedDoc: Note | null;
  comments: DocComment[];
}

async function loadDoc(docId: string): Promise<SelectedDoc> {
  const [selectedDoc, comments] = await Promise.all([
    notesService.getNote(docId),
    notesService.listComments(docId),
  ]);
  return { selectedDoc, comments };
}

/** Loads the linked doc, or the first listed one when the link is missing or not valid here. */
export async function selectDoc({
  docId,
  docs,
  projectId,
}: SelectDocOptions): Promise<SelectedDoc> {
  if (docId) {
    const linked = await loadDoc(docId);
    const isAllowed = !projectId || linked.selectedDoc?.projectId === projectId;
    if (linked.selectedDoc && isAllowed) return linked;
  }
  return docs[0] ? loadDoc(docs[0].id) : { selectedDoc: null, comments: [] };
}
