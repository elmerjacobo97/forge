"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

import { LinkButton } from "@/components/link-button";
import { ButtonGroup } from "@/components/ui/button-group";
import { getProjectSections } from "@/lib/project-navigation";

interface ProjectHeaderProps {
  project: { id: string; name: string };
  description: string;
  badge?: ReactNode;
  actions?: ReactNode;
}

/** Shared by every project section, so the title and section links never move. */
export function ProjectHeader({ project, description, badge, actions }: ProjectHeaderProps) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-3">
      <div className="min-w-0">
        <LinkButton
          href="/dev-board"
          size="sm"
          variant="outline"
          className="mb-3 md:hidden"
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
          Projects
        </LinkButton>
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="min-w-0 truncate font-pixel text-xl tracking-tight">{project.name}</h1>
          {badge}
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Project sections">
          <ButtonGroup>
            {getProjectSections(project.id).map((section) => {
              const isCurrent = section.path === pathname;
              return (
                <LinkButton
                  key={section.path}
                  href={section.path}
                  size="sm"
                  variant="outline"
                  className="aria-[current=page]:bg-muted dark:aria-[current=page]:bg-muted not-aria-[current=page]:text-muted-foreground"
                  aria-current={isCurrent ? "page" : undefined}
                >
                  {section.name}
                </LinkButton>
              );
            })}
          </ButtonGroup>
        </nav>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
