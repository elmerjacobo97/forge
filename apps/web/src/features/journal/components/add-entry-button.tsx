"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import type { JournalProject } from "../types";
import { AddEntryDialog } from "./add-entry-dialog";

export function AddEntryButton({
  date,
  defaultProjectId,
  projects,
}: {
  date: string;
  defaultProjectId?: string;
  projects: JournalProject[];
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setIsOpen(true)}
        aria-label={`Add entry on ${date}`}
      >
        <HugeiconsIcon
          icon={PlusSignIcon}
          strokeWidth={2}
          className="size-3.5"
        />
        Add
      </Button>
      {isOpen ? (
        <AddEntryDialog
          date={date}
          defaultProjectId={defaultProjectId}
          projects={projects}
          isOpen
          onOpenChange={setIsOpen}
        />
      ) : null}
    </>
  );
}
