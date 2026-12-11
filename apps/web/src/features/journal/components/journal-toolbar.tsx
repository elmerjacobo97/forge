"use client";

import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";

import { LinkButton } from "@/components/link-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { JournalProject } from "../types";
import { weekHref } from "../utils/journal-week";

export function JournalToolbar({
  weekStart,
  previousWeek,
  nextWeek,
  currentWeek,
  label,
  projectId,
  projects,
}: {
  weekStart: string;
  previousWeek: string;
  nextWeek: string;
  currentWeek: string;
  label: string;
  projectId?: string;
  projects: JournalProject[];
}) {
  const router = useRouter();
  const pathname = usePathname();

  function changeProject(value: string) {
    const target = weekHref(weekStart, value === "all" ? undefined : value);
    router.replace(target.replace("/journal", pathname));
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1">
        <LinkButton
          href={weekHref(previousWeek, projectId)}
          aria-label="Previous week"
          size="icon-sm"
          variant="outline"
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
        </LinkButton>
        <LinkButton
          href={weekHref(nextWeek, projectId)}
          aria-label="Next week"
          size="icon-sm"
          variant="outline"
        >
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
        </LinkButton>
        <LinkButton
          href={weekHref(currentWeek, projectId)}
          size="sm"
          variant="outline"
        >
          Today
        </LinkButton>
      </div>

      <p className="text-sm font-medium tabular-nums">{label}</p>

      <Select
        value={projectId ?? "all"}
        items={[
          { value: "all", label: "All projects" },
          ...projects.map((project) => ({ value: project.id, label: project.name })),
        ]}
        onValueChange={(value) => changeProject(value ?? "all")}
      >
        <SelectTrigger
          className="ml-auto min-w-32"
          aria-label="Filter by project"
        >
          <SelectValue placeholder="Project" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All projects</SelectItem>
          {projects.map((project) => (
            <SelectItem
              key={project.id}
              value={project.id}
            >
              {project.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
