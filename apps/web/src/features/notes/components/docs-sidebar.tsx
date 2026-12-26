"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Note01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";

import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { useUrlSearch } from "@/lib/hooks/use-url-search";
import { useOpenDocGroups } from "../hooks/use-open-doc-groups";
import type { NoteFilters } from "../schemas/note-filters";
import type { DocSummary, NoteProject } from "../types";
import { groupDocs } from "../utils/doc-groups";
import { buildDocsQuery, countActiveDocFilters } from "../utils/doc-meta";
import { DocsFilterMenu } from "./docs-filter-menu";
import { DocsGroup } from "./docs-group";

interface DocsSidebarProps {
  docs: DocSummary[];
  selectedDocId: string | null;
  /** Group of the open doc, which may be missing from a filtered list. */
  selectedGroupKey: string | null;
  filters: NoteFilters;
  tags: string[];
  projects: NoteProject[];
  lockedProjectId?: string;
  savedOpenGroups?: string;
  onNewDoc: () => void;
  onSelectDoc?: (docId: string) => void;
  onDeletingChange: (docId: string, isDeleting: boolean) => void;
}

export function DocsSidebar({
  docs,
  selectedDocId,
  selectedGroupKey,
  filters,
  tags,
  projects,
  lockedProjectId,
  savedOpenGroups,
  onNewDoc,
  onSelectDoc,
  onDeletingChange,
}: DocsSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isNavigating, startNavigating] = useTransition();
  const { isGroupOpen, setGroupOpen } = useOpenDocGroups(selectedGroupKey, savedOpenGroups);
  const [closedResultGroups, setClosedResultGroups] = useState<ReadonlySet<string>>(new Set());

  const applyFilters = useCallback(
    (next: Partial<NoteFilters>) => {
      const query = buildDocsQuery(filters, next);
      startNavigating(() => {
        router.replace(query ? `${pathname}?${query}` : pathname);
      });
    },
    [filters, pathname, router],
  );

  const { value: search, setValue: setSearch } = useUrlSearch(filters.q, (q) =>
    applyFilters({ q }),
  );

  const groups = useMemo(() => groupDocs(docs, projects), [docs, projects]);
  const isFiltered = Boolean(filters.q) || countActiveDocFilters(filters, lockedProjectId) > 0;

  /** Results start open, and closing one does not change what the full list remembers. */
  function handleGroupOpenChange(key: string, isOpen: boolean) {
    if (!isFiltered) {
      setGroupOpen(key, isOpen);
      return;
    }
    setClosedResultGroups((closed) => {
      const nextClosed = new Set(closed);
      if (isOpen) nextClosed.delete(key);
      else nextClosed.add(key);
      return nextClosed;
    });
  }

  function handleSelect(docId: string) {
    applyFilters({ doc: docId });
    onSelectDoc?.(docId);
  }

  return (
    <aside className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-col gap-1.5 border-b border-border p-3 pb-1.5">
        <div className="flex items-center gap-2">
          <SearchInput
            className="min-w-0 flex-1"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search docs…"
            aria-label="Search docs"
            aria-busy={isNavigating}
          />
          <Button
            size="sm"
            onClick={onNewDoc}
            className="shrink-0"
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
              className="size-3.5"
            />
            New
          </Button>
        </div>
        <DocsFilterMenu
          filters={filters}
          tags={tags}
          projects={projects}
          lockedProjectId={lockedProjectId}
          onChange={applyFilters}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {groups.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center gap-1.5 px-4 text-center">
            <HugeiconsIcon
              icon={Note01Icon}
              strokeWidth={2}
              className="size-6 text-muted-foreground/40"
            />
            <p className="text-xs font-medium">No docs found</p>
            <p className="text-[11px] text-muted-foreground">
              Refine your filters or create a new doc.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {groups.map((group) => (
              <DocsGroup
                key={group.key}
                group={group}
                selectedDocId={selectedDocId}
                isOpen={isFiltered ? !closedResultGroups.has(group.key) : isGroupOpen(group.key)}
                onOpenChange={(isOpen) => handleGroupOpenChange(group.key, isOpen)}
                onSelectDoc={handleSelect}
                onDeletingChange={onDeletingChange}
              />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
