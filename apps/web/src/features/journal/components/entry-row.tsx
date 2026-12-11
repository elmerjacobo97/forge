"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, MoreHorizontalIcon, PencilEdit01Icon } from "@hugeicons/core-free-icons";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { JOURNAL_KIND_LABELS } from "../schemas/journal-schema";
import type { JournalEntry, JournalProject } from "../types";
import { DeleteEntryDialog } from "./delete-entry-dialog";
import { EditEntryDialog } from "./edit-entry-dialog";

export function EntryRow({ entry, projects }: { entry: JournalEntry; projects: JournalProject[] }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const projectName = projects.find((project) => project.id === entry.projectId)?.name;

  const menuActions = [
    {
      label: "Edit",
      icon: PencilEdit01Icon,
      variant: undefined,
      onSelect: () => setIsEditOpen(true),
    },
    {
      label: "Delete",
      icon: Delete02Icon,
      variant: "destructive" as const,
      onSelect: () => setIsDeleteOpen(true),
    },
  ];

  return (
    <div className="group flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-accent/40">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="whitespace-pre-wrap break-words leading-snug">{entry.body}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge
            variant="secondary"
            className="text-xs rounded-md"
          >
            {JOURNAL_KIND_LABELS[entry.kind]}
          </Badge>
          {projectName ? (
            <Badge
              variant="outline"
              className="max-w-40 truncate text-xs rounded-md"
            >
              {projectName}
            </Badge>
          ) : null}
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground"
              aria-label="Entry actions"
            />
          }
        >
          <HugeiconsIcon
            icon={MoreHorizontalIcon}
            strokeWidth={2}
            className="size-3.5"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {menuActions.map((action) => (
            <DropdownMenuItem
              key={action.label}
              variant={action.variant}
              onClick={action.onSelect}
            >
              <HugeiconsIcon
                icon={action.icon}
                strokeWidth={2}
                className="size-3.5"
              />
              {action.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {isEditOpen ? (
        <EditEntryDialog
          entry={entry}
          projects={projects}
          isOpen
          onOpenChange={setIsEditOpen}
        />
      ) : null}

      {isDeleteOpen ? (
        <DeleteEntryDialog
          entry={entry}
          isOpen
          onOpenChange={setIsDeleteOpen}
        />
      ) : null}
    </div>
  );
}
