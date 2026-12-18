"use client";

import { useCallback, useMemo, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Link01Icon,
  Note01Icon,
  PlusSignIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUrlSearch } from "@/lib/hooks/use-url-search";
import { cn } from "@/lib/utils";
import type { NoteFilters } from "../schemas/note-filters";
import { DOC_KINDS, DOC_STATUSES, type Note, type NoteProject } from "../types";
import {
  buildDocsQuery,
  DOC_KIND_BADGE_CLASSES,
  DOC_KIND_LABELS,
  DOC_STATUS_BADGE_CLASSES,
  DOC_STATUS_LABELS,
} from "../utils/doc-meta";

interface DocsSidebarProps {
  docs: Note[];
  selectedDocId: string | null;
  filters: NoteFilters;
  tags: string[];
  projects: NoteProject[];
  lockedProjectId?: string;
  onNewDoc: () => void;
  onSelectDoc?: (docId: string) => void;
}

interface DocGroup {
  key: string;
  label: string;
  items: Note[];
}

export function DocsSidebar({
  docs,
  selectedDocId,
  filters,
  tags,
  projects,
  lockedProjectId,
  onNewDoc,
  onSelectDoc,
}: DocsSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isNavigating, startNavigating] = useTransition();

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

  const groups = useMemo<DocGroup[]>(() => {
    if (lockedProjectId) {
      const projectName =
        projects.find((p) => p.id === lockedProjectId)?.name ?? "Project docs";
      return docs.length > 0 ? [{ key: lockedProjectId, label: projectName, items: docs }] : [];
    }

    const projectNames = new Map(projects.map((p) => [p.id, p.name]));
    const personal: Note[] = [];
    const byProject = new Map<string, Note[]>();

    for (const doc of docs) {
      if (!doc.projectId) {
        personal.push(doc);
      } else {
        const list = byProject.get(doc.projectId) ?? [];
        list.push(doc);
        byProject.set(doc.projectId, list);
      }
    }

    const result: DocGroup[] = [];
    if (personal.length > 0) {
      result.push({ key: "personal", label: "Personal", items: personal });
    }

    const projectGroups = Array.from(byProject.entries())
      .map(([projectId, items]) => ({
        key: projectId,
        label: projectNames.get(projectId) ?? "Project",
        items,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    return [...result, ...projectGroups];
  }, [docs, lockedProjectId, projects]);

  function handleSelect(docId: string) {
    applyFilters({ doc: docId });
    onSelectDoc?.(docId);
  }

  return (
    <aside className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-col gap-2.5 border-b border-border p-3">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <HugeiconsIcon
              icon={Search01Icon}
              strokeWidth={2}
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search docs…"
              className="h-8 pl-8 text-xs"
              type="search"
              aria-busy={isNavigating}
            />
          </div>
          <Button
            size="sm"
            onClick={onNewDoc}
            className="h-8 shrink-0 px-2.5 text-xs"
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
              className="size-3.5"
            />
            New
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Select
            value={filters.kind}
            items={[
              { value: "all", label: "All types" },
              ...DOC_KINDS.map((k) => ({ value: k, label: DOC_KIND_LABELS[k] })),
            ]}
            onValueChange={(value) =>
              applyFilters({ kind: (value ?? "all") as NoteFilters["kind"] })
            }
          >
            <SelectTrigger
              className="h-7 w-full text-xs"
              aria-label="Filter by type"
            >
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {DOC_KINDS.map((k) => (
                <SelectItem
                  key={k}
                  value={k}
                >
                  {DOC_KIND_LABELS[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.status}
            items={[
              { value: "all", label: "All statuses" },
              ...DOC_STATUSES.map((s) => ({ value: s, label: DOC_STATUS_LABELS[s] })),
            ]}
            onValueChange={(value) =>
              applyFilters({ status: (value ?? "all") as NoteFilters["status"] })
            }
          >
            <SelectTrigger
              className="h-7 w-full text-xs"
              aria-label="Filter by status"
            >
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {DOC_STATUSES.map((s) => (
                <SelectItem
                  key={s}
                  value={s}
                >
                  {DOC_STATUS_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {!lockedProjectId ? (
            <Select
              value={filters.project}
              items={[
                { value: "all", label: "All projects" },
                ...projects.map((p) => ({ value: p.id, label: p.name })),
              ]}
              onValueChange={(value) => applyFilters({ project: value ?? "all" })}
            >
              <SelectTrigger
                className="h-7 w-full text-xs"
                aria-label="Filter by project"
              >
                <SelectValue placeholder="Project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {projects.map((p) => (
                  <SelectItem
                    key={p.id}
                    value={p.id}
                  >
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <Select
            value={filters.tag}
            items={[
              { value: "all", label: "All tags" },
              ...tags.map((tag) => ({ value: tag, label: `#${tag}` })),
            ]}
            onValueChange={(value) => applyFilters({ tag: value ?? "all" })}
          >
            <SelectTrigger
              className={cn("h-7 w-full text-xs", lockedProjectId && "col-span-2")}
              aria-label="Filter by tag"
            >
              <SelectValue placeholder="Tag" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tags</SelectItem>
              {tags.map((tag) => (
                <SelectItem
                  key={tag}
                  value={tag}
                >
                  #{tag}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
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
          <div className="flex flex-col gap-3">
            {groups.map((group) => (
              <section
                key={group.key}
                aria-label={group.label}
              >
                <div className="mb-1 flex items-center justify-between px-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {group.items.length}
                  </span>
                </div>
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((doc) => {
                    const isSelected = doc.id === selectedDocId;
                    const isShared = Boolean(doc.sharedAt && doc.shareToken);
                    return (
                      <li key={doc.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(doc.id)}
                          aria-current={isSelected ? "true" : undefined}
                          className={cn(
                            "flex w-full flex-col gap-1 rounded-lg px-2.5 py-2 text-left transition-colors",
                            isSelected
                              ? "bg-accent text-accent-foreground"
                              : "hover:bg-accent/50",
                          )}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="min-w-0 flex-1 truncate text-xs font-medium">
                              {doc.title}
                            </span>
                            {isShared ? (
                              <HugeiconsIcon
                                icon={Link01Icon}
                                strokeWidth={2}
                                className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400"
                                aria-label="Shared"
                              />
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-4 rounded px-1.5 text-[10px]",
                                DOC_KIND_BADGE_CLASSES[doc.kind],
                              )}
                            >
                              {DOC_KIND_LABELS[doc.kind]}
                            </Badge>
                            {doc.status ? (
                              <Badge
                                variant="outline"
                                className={cn(
                                  "h-4 rounded px-1.5 text-[10px]",
                                  DOC_STATUS_BADGE_CLASSES[doc.status],
                                )}
                              >
                                {DOC_STATUS_LABELS[doc.status]}
                              </Badge>
                            ) : null}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
