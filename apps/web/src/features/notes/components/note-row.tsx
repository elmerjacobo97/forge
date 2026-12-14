"use client";

import { useState } from "react";
import { format } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, MoreHorizontalIcon, PencilEdit01Icon } from "@hugeicons/core-free-icons";

import { Markdown } from "@/components/markdown";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Note, NoteProject } from "../types";
import { DeleteNoteDialog } from "./delete-note-dialog";
import { EditNoteDialog } from "./edit-note-dialog";

export function NoteRow({ note, projects }: { note: Note; projects: NoteProject[] }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const projectName = projects.find((project) => project.id === note.projectId)?.name;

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
    <AccordionItem
      value={note.id}
      className="transition-colors hover:bg-accent/40"
    >
      <div className="flex items-start gap-2 px-4">
        <div className="min-w-0 flex-1">
          <AccordionTrigger className="items-center gap-3 py-3 hover:no-underline">
            <div className="min-w-0 flex-1 space-y-1">
              <span className="block truncate text-sm font-medium leading-snug">{note.title}</span>
              <span className="flex flex-wrap items-center gap-2 text-xs font-normal text-muted-foreground">
                {projectName ? (
                  <Badge
                    variant="outline"
                    className="rounded-md text-xs"
                  >
                    {projectName}
                  </Badge>
                ) : null}
                {note.tags.length ? (
                  <span className="font-mono">{note.tags.map((tag) => `#${tag}`).join(" ")}</span>
                ) : null}
                <span>{format(new Date(note.createdAt), "MMM d, yyyy")}</span>
              </span>
            </div>
          </AccordionTrigger>
        </div>

        <div className="pt-2.5">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="text-muted-foreground"
                  aria-label={`Actions for ${note.title}`}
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
        </div>
      </div>

      <AccordionContent className="px-4 pb-3.5">
        <div className="border-t border-border/60 pt-3">
          <Markdown content={note.content} />
        </div>
      </AccordionContent>

      {isEditOpen ? (
        <EditNoteDialog
          note={note}
          projects={projects}
          isOpen
          onOpenChange={setIsEditOpen}
        />
      ) : null}

      {isDeleteOpen ? (
        <DeleteNoteDialog
          note={note}
          isOpen
          onOpenChange={setIsDeleteOpen}
        />
      ) : null}
    </AccordionItem>
  );
}
