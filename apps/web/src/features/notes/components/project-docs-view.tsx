import { ProjectHeader } from "@/features/dev-board/components/project-header";
import { cn } from "@/lib/utils";
import { Notes } from "../notes";
import type { NoteFilters } from "../schemas/note-filters";
import type { DocComment, Note, NoteProject } from "../types";
import { DOCS_VIEWPORT_HEIGHT_CLASS } from "../utils/docs-layout";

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
    <div className={cn("flex h-full min-h-0 flex-col gap-4", DOCS_VIEWPORT_HEIGHT_CLASS)}>
      <ProjectHeader
        project={project}
        description="Specs, notes, and decisions scoped to this project."
      />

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
