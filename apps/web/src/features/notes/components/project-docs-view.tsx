import { HugeiconsIcon } from "@hugeicons/react";
import {
  Analytics01Icon,
  ArrowLeft01Icon,
  LayoutThreeColumnIcon,
} from "@hugeicons/core-free-icons";

import { LinkButton } from "@/components/link-button";
import { Notes } from "../notes";
import type { NoteFilters } from "../schemas/note-filters";
import type { DocComment, Note, NoteProject } from "../types";

interface ProjectDocsViewProps {
  userId?: string;
  project: NoteProject;
  notes: Note[];
  selectedDoc: Note | null;
  comments: DocComment[];
  filters: NoteFilters;
  tags: string[];
  total: number;
}

export function ProjectDocsView({
  userId,
  project,
  notes,
  selectedDoc,
  comments,
  filters,
  tags,
  total,
}: ProjectDocsViewProps) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <LinkButton
            href="/dev-board"
            size="sm"
            variant="outline"
            className="mb-2"
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              strokeWidth={2}
              className="size-3.5"
            />
            Projects
          </LinkButton>
          <h1 className="min-w-0 truncate font-pixel text-xl tracking-tight">
            {project.name} · Docs
          </h1>
          <p className="text-xs text-muted-foreground">
            Specs, notes, and decisions scoped to this project.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LinkButton
            href={`/dev-board/${project.id}`}
            size="sm"
            variant="outline"
          >
            <HugeiconsIcon
              icon={LayoutThreeColumnIcon}
              strokeWidth={2}
              className="size-3.5"
            />
            Board
          </LinkButton>
          <LinkButton
            href={`/dev-board/${project.id}/analytics`}
            size="sm"
            variant="outline"
          >
            <HugeiconsIcon
              icon={Analytics01Icon}
              strokeWidth={2}
              className="size-3.5"
            />
            Analytics
          </LinkButton>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <Notes
          userId={userId}
          notes={notes}
          selectedDoc={selectedDoc}
          comments={comments}
          filters={filters}
          tags={tags}
          projects={[project]}
          total={total}
          lockedProjectId={project.id}
          hideHeader
        />
      </div>
    </div>
  );
}
