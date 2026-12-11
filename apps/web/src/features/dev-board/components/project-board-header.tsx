import { HugeiconsIcon } from "@hugeicons/react";
import {
  Analytics01Icon,
  ArrowLeft01Icon,
  Calendar03Icon,
  PlusSignIcon,
  RefreshIcon,
  WorkflowSquare01Icon,
} from "@hugeicons/core-free-icons";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PROJECT_STATUS_LABELS } from "../types/project";
import type { Project, ProjectStatus } from "../types/project";
import { LinkButton } from "@/components/link-button";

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
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <LinkButton
          href="/dev-board"
          size="sm"
          variant="outline"
          className="mb-3"
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
          Projects
        </LinkButton>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="min-w-0 truncate font-heading text-lg font-medium tracking-tight">
            {project.name}
          </h1>
          <Badge
            variant="outline"
            role="status"
            aria-label={`Project status: ${PROJECT_STATUS_LABELS[project.status]}`}
            className={cn(PROJECT_STATUS_BADGE_STYLES[project.status], "rounded-md")}
          >
            {PROJECT_STATUS_LABELS[project.status]}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          {ticketCount} ticket{ticketCount === 1 ? "" : "s"} · drag to move · timer starts in
          &quot;In Progress&quot;
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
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
        <LinkButton
          href={`/dev-board/${project.id}/analytics`}
          aria-label="Analytics"
          size="sm"
          variant="outline"
          className="px-2 md:px-3"
        >
          <HugeiconsIcon
            icon={Analytics01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
          <span className="hidden md:inline">Analytics</span>
        </LinkButton>
        <LinkButton
          href={`/dev-board/${project.id}/flows`}
          aria-label="Flows"
          size="sm"
          variant="outline"
          className="px-2 md:px-3"
        >
          <HugeiconsIcon
            icon={WorkflowSquare01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
          <span className="hidden md:inline">Flows</span>
        </LinkButton>
        <LinkButton
          href={`/meetings/new?projectId=${project.id}&returnTo=project`}
          aria-label="New meeting"
          size="sm"
          variant="outline"
          className="px-2 md:px-3"
        >
          <HugeiconsIcon
            icon={Calendar03Icon}
            strokeWidth={2}
            className="size-3.5"
          />
          <span className="hidden md:inline">New meeting</span>
        </LinkButton>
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
      </div>
    </div>
  );
}
