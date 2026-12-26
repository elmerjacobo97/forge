import { ProjectHeader } from "@/features/dev-board/components/project-header";
import { cn } from "@/lib/utils";
import { Notes } from "../notes";
import type { NoteFilters } from "../schemas/note-filters";
import type { DocComment, DocSummary, Note, NoteProject, ProjectShare } from "../types";
import { DOCS_VIEWPORT_HEIGHT_CLASS } from "../utils/docs-layout";
import type { DocsPreferences } from "../utils/docs-preferences";
import { ProjectSharePopover } from "./project-share-popover";

interface ProjectDocsViewProps {
  userId?: string;
  project: NoteProject;
  share: ProjectShare;
  docs: DocSummary[];
  selectedDoc: Note | null;
  comments: DocComment[];
  filters: NoteFilters;
  tags: string[];
  preferences: DocsPreferences;
}

export function ProjectDocsView({
  userId,
  project,
  share,
  docs,
  selectedDoc,
  comments,
  filters,
  tags,
  preferences,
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
          docs={docs}
          selectedDoc={selectedDoc}
          comments={comments}
          filters={filters}
          tags={tags}
          projects={[project]}
          lockedProjectId={project.id}
          hideHeader
          preferences={preferences}
        />
      </div>
    </div>
  );
}
