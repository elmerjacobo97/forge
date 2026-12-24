import { ProjectHeader } from "@/features/dev-board/components/project-header";
import { cn } from "@/lib/utils";
import { Notes } from "../notes";
import type { NoteFilters } from "../schemas/note-filters";
import type { DocComment, Note, NoteProject, ProjectShare } from "../types";
import { DOCS_VIEWPORT_HEIGHT_CLASS } from "../utils/docs-layout";
import { ProjectSharePopover } from "./project-share-popover";

interface ProjectDocsViewProps {
  userId?: string;
  project: NoteProject;
  share: ProjectShare;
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
  share,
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
        actions={
          <ProjectSharePopover
            projectId={project.id}
            share={share}
          />
        }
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
