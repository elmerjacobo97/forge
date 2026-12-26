import type { ReactNode } from "react";

import { ProjectHeader } from "@/features/dev-board/components/project-header";
import { cn } from "@/lib/utils";
import type { NoteProject, ProjectShare } from "../types";
import { DOCS_VIEWPORT_HEIGHT_CLASS } from "../utils/docs-layout";
import { ProjectSharePopover } from "./project-share-popover";

interface ProjectDocsViewProps {
  project: NoteProject;
  share: ProjectShare;
  children: ReactNode;
}

export function ProjectDocsView({ project, share, children }: ProjectDocsViewProps) {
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

      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
