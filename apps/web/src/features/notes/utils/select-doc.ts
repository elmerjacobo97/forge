import "server-only";

import { notesService } from "../services/notes-service";
import type { Note } from "../types";

interface SelectDocOptions {
  docId: string | undefined;
  notes: Note[];
  /** When set, a linked doc from another project is ignored. */
  projectId?: string;
}

/** Resolves the doc to open, even when a link points outside the loaded list. */
export async function selectDoc({
  docId,
  notes,
  projectId,
}: SelectDocOptions): Promise<Note | null> {
  const firstDoc = notes[0] ?? null;
  if (!docId) return firstDoc;

  const listedDoc = notes.find((note) => note.id === docId);
  if (listedDoc) return listedDoc;

  const linkedDoc = await notesService.getNote(docId);
  if (!linkedDoc || (projectId && linkedDoc.projectId !== projectId)) return firstDoc;
  return linkedDoc;
}
