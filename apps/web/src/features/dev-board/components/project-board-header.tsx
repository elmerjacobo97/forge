import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon, RefreshIcon } from "@hugeicons/core-free-icons";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PROJECT_STATUS_LABELS } from "../types/project";
import type { Project, ProjectStatus } from "../types/project";
import { ProjectHeader } from "./project-header";

const PROJECT_STATUS_BADGE_STYLES: Record<ProjectStatus, string> = {
  planned: "border-border bg-muted/60 text-muted-foreground",
  in_progress: "border-primary/30 bg-primary/10 text-primary",
  paused: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  archived: "border-border bg-transparent text-muted-foreground",
};

interface ProjectBoardHeaderProps {
  project: Project;
  ticketCount: number;
  isRefreshing: boolean;
  onRefresh: () => void;
  onNewTicket: () => void;
}

export function ProjectBoardHeader({
  project,
  ticketCount,
  isRefreshing,
  onRefresh,
  onNewTicket,
}: ProjectBoardHeaderProps) {
  return (
    <ProjectHeader
      project={project}
      description={`${ticketCount} ticket${ticketCount === 1 ? "" : "s"} · drag to move · timer starts in "In Progress"`}
      badge={
        <Badge
          variant="outline"
          role="status"
          aria-label={`Project status: ${PROJECT_STATUS_LABELS[project.status]}`}
          className={PROJECT_STATUS_BADGE_STYLES[project.status]}
        >
          {PROJECT_STATUS_LABELS[project.status]}
        </Badge>
      }
      actions={
        <>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh board"
            title="Refresh board"
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              strokeWidth={2}
              className={cn("size-3.5", isRefreshing && "animate-spin")}
            />
          </Button>
          <Button
            size="sm"
            onClick={onNewTicket}
            className="gap-1.5"
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
              className="size-3.5"
            />
            New Ticket
          </Button>
        </>
      }
    />
  );
}
