"use client";

import { sharedProjectPath } from "@forge/core";

import { disableProjectShareAction, enableProjectShareAction } from "../project-share-actions";
import type { ProjectShare } from "../types";
import { SharePopover } from "./share-popover";

interface ProjectSharePopoverProps {
  projectId: string;
  share: ProjectShare;
}

function describeSharedDocs(count: number): string {
  if (count === 0) return "It has no docs yet: open a doc and turn on Share to add it.";
  return `It lists the ${count} shared ${count === 1 ? "doc" : "docs"} of this project, never the private ones.`;
}

export function ProjectSharePopover({ projectId, share }: ProjectSharePopoverProps) {
  const sharePath = share.sharedAt && share.shareToken ? sharedProjectPath(share.shareToken) : null;

  return (
    <SharePopover
      sharePath={sharePath}
      triggerLabel={sharePath ? "Project shared" : "Share project"}
      title="One link for the project"
      description={describeSharedDocs(share.sharedDocCount)}
      onEnable={(options) => enableProjectShareAction(projectId, options)}
      onDisable={() => disableProjectShareAction(projectId)}
    />
  );
}
