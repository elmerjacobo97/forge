"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Note01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";

import { ListPagination } from "@/components/list-pagination";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AddNoteDialog } from "./components/add-note-dialog";
import { DocWorkspace } from "./components/doc-workspace";
import { DocsSidebar } from "./components/docs-sidebar";
import type { NoteFilters } from "./schemas/note-filters";
import type { DocComment, Note, NoteProject } from "./types";
import { buildDocsQuery } from "./utils/doc-meta";

interface NotesProps {
  notes: Note[];
  selectedDoc?: Note | null;
  comments?: DocComment[];
  filters: NoteFilters;
  tags: string[];
  projects: NoteProject[];
  total: number;
  lockedProjectId?: string;
  hideHeader?: boolean;
}

export function Notes({
  notes,
  selectedDoc,
  comments = [],
  filters,
  tags,
  projects,
  total,
  lockedProjectId,
  hideHeader = false,
}: NotesProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [mobileView, setMobileView] = useState<"list" | "doc">("list");

  const activeDoc =
    selectedDoc ??
    (filters.doc ? notes.find((n) => n.id === filters.doc) : undefined) ??
    notes[0] ??
    null;

  function handleCreated(id: string) {
    const query = buildDocsQuery(filters, { doc: id });
    router.replace(query ? `${pathname}?${query}` : pathname);
    setMobileView("doc");
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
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

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
        <div
          className={cn(
            "min-h-0 flex-col gap-2",
            mobileView === "doc" && activeDoc ? "hidden lg:flex" : "flex",
          )}
        >
          <div className="min-h-0 flex-1">
            <DocsSidebar
              docs={notes}
              selectedDocId={activeDoc?.id ?? null}
              filters={filters}
              tags={tags}
              projects={projects}
              lockedProjectId={lockedProjectId}
              onNewDoc={() => setIsAddOpen(true)}
              onSelectDoc={() => setMobileView("doc")}
            />
          </div>
          <ListPagination
            loaded={notes.length}
            total={total}
          />
        </div>

        <div
          className={cn(
            "min-h-0 flex-col",
            mobileView === "list" && activeDoc ? "hidden lg:flex" : "flex",
          )}
        >
          {activeDoc ? (
            <DocWorkspace
              key={activeDoc.id}
              doc={activeDoc}
              comments={comments}
              projects={projects}
              lockedProjectId={lockedProjectId}
              onBackToList={() => setMobileView("list")}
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
