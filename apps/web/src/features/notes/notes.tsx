"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Note01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AddNoteDialog } from "./components/add-note-dialog";
import { DocWorkspace } from "./components/doc-workspace";
import { DocsSidebar } from "./components/docs-sidebar";
import { useDocsListVisibility } from "./hooks/use-docs-list-visibility";
import { useDocsRealtime } from "./hooks/use-docs-realtime";
import type { NoteFilters } from "./schemas/note-filters";
import type { DocComment, DocSummary, Note, NoteProject } from "./types";
import { DOCS_VIEWPORT_HEIGHT_CLASS } from "./utils/docs-layout";
import { getDocGroupKey } from "./utils/doc-groups";
import type { DocsPreferences } from "./utils/docs-preferences";
import { buildDocsQuery } from "./utils/doc-meta";
import type { DocChange, DocCommentChange } from "./utils/docs-realtime";

const REALTIME_REFRESH_DEBOUNCE_MS = 150;

interface NotesProps {
  userId?: string;
  docs: DocSummary[];
  selectedDoc: Note | null;
  comments?: DocComment[];
  filters: NoteFilters;
  tags: string[];
  projects: NoteProject[];
  lockedProjectId?: string;
  hideHeader?: boolean;
  preferences?: DocsPreferences;
}

export function Notes({
  userId,
  docs,
  selectedDoc,
  comments = [],
  filters,
  tags,
  projects,
  lockedProjectId,
  hideHeader = false,
  preferences,
}: NotesProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [prevLinkedDocId, setPrevLinkedDocId] = useState(filters.doc);
  const [mobileView, setMobileView] = useState<"list" | "doc">(filters.doc ? "doc" : "list");
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (filters.doc !== prevLinkedDocId) {
    setPrevLinkedDocId(filters.doc);
    if (filters.doc) setMobileView("doc");
  }

  const { isListHidden, toggleList } = useDocsListVisibility(preferences?.listHidden);
  const activeDocId = selectedDoc?.id ?? null;
  // Without an open doc there is no button to bring the list back, so it stays.
  const isListCollapsed = isListHidden && selectedDoc !== null;
  const loadedDocIds = useMemo(() => new Set(docs.map((doc) => doc.id)), [docs]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, []);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      router.refresh();
    }, REALTIME_REFRESH_DEBOUNCE_MS);
  }, [router]);

  const handleRealtimeDoc = useCallback(
    (change: DocChange) => {
      if (
        lockedProjectId &&
        change.doc.projectId !== lockedProjectId &&
        !loadedDocIds.has(change.doc.id) &&
        change.doc.id !== activeDocId
      ) {
        return;
      }
      scheduleRefresh();
    },
    [lockedProjectId, loadedDocIds, activeDocId, scheduleRefresh],
  );

  const handleRealtimeComment = useCallback(
    (change: DocCommentChange) => {
      if (!activeDocId || change.comment.noteId !== activeDocId) return;
      scheduleRefresh();
    },
    [activeDocId, scheduleRefresh],
  );

  useDocsRealtime(userId, {
    onDocChange: handleRealtimeDoc,
    onCommentChange: handleRealtimeComment,
  });

  function handleCreated(id: string) {
    const query = buildDocsQuery(filters, { doc: id });
    router.replace(query ? `${pathname}?${query}` : pathname);
    setMobileView("doc");
  }

  function handleDeletingChange(docId: string, isDeleting: boolean) {
    setDeletingDocId(isDeleting ? docId : null);
  }

  /** Without a linked doc the newest one opens, so another update could replace the open doc. */
  function linkActiveDoc() {
    if (!activeDocId || filters.doc === activeDocId) return;
    const params = new URLSearchParams(searchParams);
    params.set("doc", activeDocId);
    router.replace(`${pathname}?${params}`, { scroll: false });
  }

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col gap-4",
        !hideHeader && DOCS_VIEWPORT_HEIGHT_CLASS,
      )}
    >
      {!hideHeader ? (
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-pixel text-xl tracking-tight">Docs</h1>
            <p className="text-xs text-muted-foreground">
              Specs, notes, meeting summaries, and decisions with shareable client review.
            </p>
          </div>
        </div>
      ) : null}

      <div
        className={cn(
          "grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-rows-[minmax(0,1fr)]",
          !isListCollapsed && "lg:grid-cols-[290px_minmax(0,1fr)]",
        )}
      >
        <div
          className={cn(
            "min-h-0 flex-col",
            mobileView === "doc" && selectedDoc ? "hidden lg:flex" : "flex",
            isListCollapsed && "lg:hidden",
          )}
        >
          <div className="min-h-0 flex-1">
            <DocsSidebar
              docs={docs}
              selectedDocId={activeDocId}
              selectedGroupKey={selectedDoc ? getDocGroupKey(selectedDoc) : null}
              filters={filters}
              tags={tags}
              projects={projects}
              lockedProjectId={lockedProjectId}
              savedOpenGroups={preferences?.openGroups}
              onNewDoc={() => setIsAddOpen(true)}
              onSelectDoc={() => setMobileView("doc")}
              onDeletingChange={handleDeletingChange}
            />
          </div>
        </div>

        <div
          className={cn(
            "min-h-0 flex-col",
            mobileView === "list" && selectedDoc ? "hidden lg:flex" : "flex",
          )}
        >
          {selectedDoc ? (
            <DocWorkspace
              key={selectedDoc.id}
              doc={selectedDoc}
              comments={comments}
              projects={projects}
              lockedProjectId={lockedProjectId}
              onBackToList={() => setMobileView("list")}
              isListHidden={isListCollapsed}
              onToggleList={toggleList}
              onEditStart={linkActiveDoc}
              isBeingDeleted={deletingDocId === selectedDoc.id}
              onDeletingChange={handleDeletingChange}
            />
          ) : (
            <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/40 p-8 text-center">
              <HugeiconsIcon
                icon={Note01Icon}
                strokeWidth={2}
                className="size-8 text-muted-foreground/40"
              />
              <div className="space-y-1">
                <p className="text-sm font-medium">No doc selected</p>
                <p className="text-xs text-muted-foreground">
                  Create a new spec, note, or decision to get started.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => setIsAddOpen(true)}
              >
                <HugeiconsIcon
                  icon={PlusSignIcon}
                  strokeWidth={2}
                  className="size-3.5"
                />
                New Doc
              </Button>
            </div>
          )}
        </div>
      </div>

      <AddNoteDialog
        projects={projects}
        defaultProjectId={
          lockedProjectId ?? (filters.project !== "all" ? filters.project : undefined)
        }
        lockedProjectId={lockedProjectId}
        isOpen={isAddOpen}
        onOpenChange={setIsAddOpen}
        onCreated={handleCreated}
      />
    </div>
  );
}
