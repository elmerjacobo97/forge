import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DocKind, DocStatus } from "../types";
import {
  DOC_KIND_BADGE_CLASSES,
  DOC_KIND_LABELS,
  DOC_STATUS_BADGE_CLASSES,
  DOC_STATUS_LABELS,
} from "../utils/doc-meta";

interface DocMetaBadgesProps {
  kind: DocKind;
  status: DocStatus | null;
  projectName?: string | null;
}

export function DocMetaBadges({ kind, status, projectName }: DocMetaBadgesProps) {
  return (
    <>
      <Badge
        variant="outline"
        className={cn("h-5 px-2 text-[11px]", DOC_KIND_BADGE_CLASSES[kind])}
      >
        {DOC_KIND_LABELS[kind]}
      </Badge>
      {status ? (
        <Badge
          variant="outline"
          className={cn("h-5 px-2 text-[11px]", DOC_STATUS_BADGE_CLASSES[status])}
        >
          {DOC_STATUS_LABELS[status]}
        </Badge>
      ) : null}
      {projectName ? (
        <Badge
          variant="outline"
          className="h-5 max-w-full shrink px-2 text-[11px]"
        >
          <span className="truncate">{projectName}</span>
        </Badge>
      ) : null}
    </>
  );
}
