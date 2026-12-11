import Link from "next/link";

import type { Project } from "@/features/dev-board/types/project";
import { mapHref, type MapParams } from "../schemas/map-params";
import type { ProjectFlow, ProjectMap } from "../types";
import { DeleteMapItemDialog } from "./delete-map-item-dialog";
import { DependencyChips } from "./dependency-chips";
import { FlowSteps } from "./flow-steps";
import { ModuleMap } from "./module-map";
import { LinkButton } from "@/components/link-button";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

interface ProjectMapViewProps {
  project: Project;
  map: ProjectMap;
  params: MapParams;
  flow: ProjectFlow | null;
}

function Notice({ children, backHref }: { children: string; backHref: string }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-border p-4 text-sm">
      <p>{children}</p>
      <LinkButton
        href={backHref}
        size="sm"
        variant="outline"
      >
        <HugeiconsIcon
          icon={ArrowLeft01Icon}
          strokeWidth={2}
          className="size-3.5"
        />
        Back
      </LinkButton>
    </div>
  );
}

type MapModule = ProjectMap["modules"][number];

function breadcrumb(
  projectId: string,
  rootHref: string,
  currentModule: MapModule | undefined,
  flow: ProjectFlow | null,
) {
  if (!currentModule) return "Modules and flows written by your agent.";
  return (
    <>
      <Link
        href={rootHref}
        className="underline-offset-4 hover:underline"
      >
        Modules
      </Link>
      {" / "}
      {flow ? (
        <Link
          href={mapHref(projectId, { moduleSlug: currentModule.slug })}
          className="underline-offset-4 hover:underline"
        >
          {currentModule.name}
        </Link>
      ) : (
        currentModule.name
      )}
      {flow ? ` / ${flow.title}` : ""}
    </>
  );
}

function moduleDetails(
  projectId: string,
  currentModule: MapModule,
  map: ProjectMap,
  known: Set<string>,
) {
  const moduleFlows = map.flows.filter((item) => item.moduleSlug === currentModule.slug);
  return (
    <div className="flex flex-col gap-3">
      {currentModule.description && <p className="text-sm">{currentModule.description}</p>}
      <DependencyChips
        dependsOn={currentModule.dependsOn}
        known={known}
      />
      <ul className="flex flex-col gap-2">
        {moduleFlows.map((item) => (
          <li key={item.slug}>
            <Link
              href={mapHref(projectId, {
                moduleSlug: currentModule.slug,
                flowSlug: item.slug,
              })}
              className="flex flex-col gap-0.5 rounded-lg border border-border p-3 transition-colors hover:bg-muted/40"
            >
              <span className="text-sm font-medium">{item.title}</span>
              <span className="text-xs text-muted-foreground">
                {item.stepCount} step{item.stepCount === 1 ? "" : "s"}
                {item.summary ? ` · ${item.summary}` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {moduleFlows.length === 0 && (
        <p className="text-sm text-muted-foreground">No flows in this module yet.</p>
      )}
    </div>
  );
}

function flowDetails(flow: ProjectFlow) {
  return (
    <div className="flex flex-col gap-3">
      {flow.summary && <p className="text-sm">{flow.summary}</p>}
      {flow.commit && (
        <p className="font-mono text-xs text-muted-foreground">commit {flow.commit}</p>
      )}
      <FlowSteps steps={flow.steps} />
    </div>
  );
}

function deleteControl(
  projectId: string,
  rootHref: string,
  currentModule: MapModule | undefined,
  flow: ProjectFlow | null,
) {
  if (!currentModule) return null;
  if (flow) {
    return (
      <DeleteMapItemDialog
        kind="flow"
        projectId={projectId}
        slug={flow.slug}
        name={flow.title}
        redirectHref={mapHref(projectId, { moduleSlug: currentModule.slug })}
      />
    );
  }
  return (
    <DeleteMapItemDialog
      kind="module"
      projectId={projectId}
      slug={currentModule.slug}
      name={currentModule.name}
      redirectHref={rootHref}
    />
  );
}

function mapNotice(
  projectId: string,
  rootHref: string,
  params: MapParams,
  flow: ProjectFlow | null,
  currentModule: MapModule | undefined,
  map: ProjectMap,
) {
  if (params.flowSlug && !flow) {
    return <Notice backHref={rootHref}>This flow does not exist.</Notice>;
  }
  if (!params.flowSlug && params.moduleSlug && !currentModule) {
    return <Notice backHref={rootHref}>This module does not exist.</Notice>;
  }
  if (!params.flowSlug && !params.moduleSlug && map.modules.length === 0) {
    return (
      <Notice backHref={`/dev-board/${projectId}`}>
        No map yet. Ask your agent to map this project with the forge-flows skill.
      </Notice>
    );
  }
  return null;
}

export function ProjectMapView({ project, map, params, flow }: ProjectMapViewProps) {
  const rootHref = mapHref(project.id);
  const currentModule = map.modules.find(
    (item) => item.slug === (flow?.moduleSlug ?? params.moduleSlug),
  );
  const known = new Set(map.modules.map((item) => item.slug));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <LinkButton
            href={`/dev-board/${project.id}`}
            size="sm"
            variant="outline"
            className="mb-3"
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              strokeWidth={2}
              className="size-3.5"
            />
            {project.name}
          </LinkButton>
          <h1 className="font-heading text-lg font-medium tracking-tight">Flows</h1>
          <p className="text-xs text-muted-foreground">
            {breadcrumb(project.id, rootHref, currentModule, flow)}
          </p>
        </div>
        {deleteControl(project.id, rootHref, currentModule, flow)}
      </div>

      {mapNotice(project.id, rootHref, params, flow, currentModule, map)}
      {!params.flowSlug && !params.moduleSlug && map.modules.length > 0 && (
        <ModuleMap
          projectId={project.id}
          map={map}
        />
      )}

      {!flow && currentModule && moduleDetails(project.id, currentModule, map, known)}
      {flow && flowDetails(flow)}
    </div>
  );
}
