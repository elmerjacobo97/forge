"use client";

import { useState, useTransition } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Clock01Icon, Delete02Icon, PencilEdit01Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { ActionsMenuTrigger } from "@/components/actions-menu-trigger";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { deleteWorkLogAction } from "../actions";
import { WORK_LOG_KINDS, WORK_LOG_KIND_LABELS } from "../types";
import type { WorkLog, WorkLogKind, WorkLogProjectOption } from "../types";
import type { WorkLogSearchFilters } from "../utils/week";
import { formatMinutesShort } from "../utils/weekly-markdown";

interface WorkLogEntriesProps {
  entries: WorkLog[];
  projects: WorkLogProjectOption[];
  participants: string[];
  filters: WorkLogSearchFilters;
  onFilterChange: (patch: Partial<WorkLogSearchFilters>) => void;
  onEdit: (entry: WorkLog) => void;
  onMutated: () => void;
}

const KIND_BADGE_CLASS: Record<WorkLogKind, string> = {
  meeting: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  review: "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300",
  support: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  milestone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  other: "border-border bg-muted text-muted-foreground",
};

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function WorkLogEntries({
  entries,
  projects,
  participants,
  filters,
  onFilterChange,
  onEdit,
  onMutated,
}: WorkLogEntriesProps) {
  const [deleteTarget, setDeleteTarget] = useState<WorkLog | null>(null);
  const [isDeleting, startDelete] = useTransition();
  const isClient = useIsClient();

  const projectsById = new Map(projects.map((p) => [p.id, p.name]));
  const totalMinutes = entries.reduce((sum, entry) => sum + (entry.durationMinutes ?? 0), 0);
  const hasActiveFilters =
    filters.kind !== "all" || filters.projectId !== "all" || filters.participant !== "all";

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    startDelete(async () => {
      const result = await deleteWorkLogAction(id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("Work log deleted.");
      setDeleteTarget(null);
      onMutated();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filters.kind}
            items={[
              { value: "all", label: "All kinds" },
              ...WORK_LOG_KINDS.map((kind) => ({
                value: kind,
                label: WORK_LOG_KIND_LABELS[kind],
              })),
            ]}
            onValueChange={(value) => {
              if (value) onFilterChange({ kind: value as WorkLogKind | "all" });
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label="Filter by kind"
              className="w-36"
            >
              <SelectValue placeholder="All kinds" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All kinds</SelectItem>
              {WORK_LOG_KINDS.map((kind) => (
                <SelectItem
                  key={kind}
                  value={kind}
                >
                  {WORK_LOG_KIND_LABELS[kind]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.projectId}
            items={[
              { value: "all", label: "All projects" },
              { value: "none", label: "General (no project)" },
              ...projects.map((project) => ({ value: project.id, label: project.name })),
            ]}
            onValueChange={(value) => {
              if (value) onFilterChange({ projectId: value });
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label="Filter by project"
              className="w-44"
            >
              <SelectValue placeholder="All projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              <SelectItem value="none">General (no project)</SelectItem>
              {projects.map((project) => (
                <SelectItem
                  key={project.id}
                  value={project.id}
                >
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.participant}
            items={[
              { value: "all", label: "All participants" },
              ...participants.map((person) => ({ value: person, label: person })),
            ]}
            onValueChange={(value) => {
              if (value) onFilterChange({ participant: value });
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label="Filter by participant"
              className="w-44"
            >
              <SelectValue placeholder="All participants" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All participants</SelectItem>
              {participants.map((person) => (
                <SelectItem
                  key={person}
                  value={person}
                >
                  {person}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onFilterChange({ kind: "all", projectId: "all", participant: "all" })}
            >
              Clear filters
            </Button>
          ) : null}
        </div>

        <div className="text-xs text-muted-foreground">
          {entries.length} {entries.length === 1 ? "entry" : "entries"}
          {totalMinutes > 0 ? ` · ${formatMinutesShort(totalMinutes)}` : ""}
        </div>
      </div>

      {entries.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HugeiconsIcon
                icon={Clock01Icon}
                strokeWidth={2}
              />
            </EmptyMedia>
            <EmptyTitle>
              {hasActiveFilters
                ? "No work logs match the current filters"
                : "No work logs recorded for this week"}
            </EmptyTitle>
            <EmptyDescription>
              {hasActiveFilters
                ? "Try clearing filters or switching weeks."
                : "Capture meetings, reviews, support, or milestones with ⌘⇧L."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {entries.map((entry) => {
            const projectName = entry.projectId
              ? (projectsById.get(entry.projectId) ?? "Unknown project")
              : "General";

            return (
              <div
                key={entry.id}
                className="flex items-start justify-between gap-2 p-4"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={KIND_BADGE_CLASS[entry.kind]}
                    >
                      {WORK_LOG_KIND_LABELS[entry.kind]}
                    </Badge>
                    <Badge
                      variant="secondary"
                      className="max-w-full"
                    >
                      <span className="truncate">{projectName}</span>
                    </Badge>
                    {entry.durationMinutes !== null ? (
                      <span className="text-xs font-medium text-muted-foreground">
                        {formatMinutesShort(entry.durationMinutes)}
                      </span>
                    ) : null}
                    <span className="text-xs text-muted-foreground">
                      {/* The server does not know the reader's time zone. */}
                      {isClient ? formatTimestamp(entry.occurredAt) : null}
                    </span>
                  </div>

                  <p className="text-sm font-medium leading-snug">{entry.summary}</p>

                  {entry.participants.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {entry.participants.map((person) => (
                        <span
                          key={person}
                          className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
                        >
                          @{person}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {entry.notes ? (
                    <p className="line-clamp-3 whitespace-pre-wrap text-xs text-muted-foreground">
                      {entry.notes}
                    </p>
                  ) : null}
                </div>

                <DropdownMenu>
                  <ActionsMenuTrigger
                    label={`Actions for ${entry.summary}`}
                    className="-mt-1.5 -mr-1.5"
                  />
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(entry)}>
                      <HugeiconsIcon
                        icon={PencilEdit01Icon}
                        strokeWidth={2}
                      />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setDeleteTarget(entry)}
                    >
                      <HugeiconsIcon
                        icon={Delete02Icon}
                        strokeWidth={2}
                      />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete work log?</DialogTitle>
            <DialogDescription>
              This permanently removes &ldquo;{deleteTarget?.summary}&rdquo; from your work log.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
