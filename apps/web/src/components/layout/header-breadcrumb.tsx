import { Fragment } from "react";
import Link from "next/link";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import type { Project } from "@/features/dev-board/types/project";
import { findProjectByPath, getProjectSections } from "@/lib/project-navigation";
import type { ToolDef } from "@/lib/tools";

interface HeaderBreadcrumbProps {
  tool: ToolDef;
  path: string;
  projects: Project[];
}

interface Crumb {
  name: string;
  path: string;
}

function buildCrumbs({ tool, path, projects }: HeaderBreadcrumbProps): Crumb[] {
  const project = findProjectByPath(projects, path);
  if (!project) return [tool];

  const [home, ...sections] = getProjectSections(project.id);
  const section = sections.find((item) => item.path === path);
  return [tool, { name: project.name, path: home.path }, ...(section ? [section] : [])];
}

/** Small screens show only the current page. */
export function HeaderBreadcrumb(props: HeaderBreadcrumbProps) {
  const crumbs = buildCrumbs(props);
  const parents = crumbs.slice(0, -1);
  const current = crumbs[crumbs.length - 1];

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {parents.map((crumb) => (
          <Fragment key={crumb.path}>
            <BreadcrumbItem className="hidden md:inline-flex">
              <BreadcrumbLink render={<Link href={crumb.path} />}>{crumb.name}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
          </Fragment>
        ))}
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">{current.name}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
