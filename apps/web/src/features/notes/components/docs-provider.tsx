"use client";

import { createContext, use, useMemo, useState, type ReactNode } from "react";

import type { NoteFilters } from "../schemas/note-filters";
import type { NoteProject } from "../types";
import type { DocsPreferences } from "../utils/docs-preferences";

interface DocsScreen {
  filters: NoteFilters;
  tags: string[];
  projects: NoteProject[];
  /** Set when the screen shows the docs of a single project. */
  lockedProjectId?: string;
  preferences: DocsPreferences;
}

interface DocsContextValue extends DocsScreen {
  /** The editor of this doc must not save its draft on leaving. */
  deletingDocId: string | null;
  setDeletingDocId: (docId: string | null) => void;
}

const DocsContext = createContext<DocsContextValue | null>(null);

/** Holds what every part of the Docs screen needs, so components do not pass it along. */
export function DocsProvider({
  children,
  filters,
  tags,
  projects,
  lockedProjectId,
  preferences,
}: DocsScreen & { children: ReactNode }) {
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const value = useMemo(
    () => ({
      filters,
      tags,
      projects,
      lockedProjectId,
      preferences,
      deletingDocId,
      setDeletingDocId,
    }),
    [filters, tags, projects, lockedProjectId, preferences, deletingDocId],
  );

  return <DocsContext value={value}>{children}</DocsContext>;
}

export function useDocs(): DocsContextValue {
  const docs = use(DocsContext);
  if (!docs) throw new Error("useDocs must be used inside DocsProvider");
  return docs;
}
