import type { ReactNode } from "react";
import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DocComment } from "../types";

interface DocCommentItemProps {
  comment: Pick<DocComment, "id" | "authorName" | "body" | "resolvedAt" | "createdAt">;
  actions?: ReactNode;
  size?: "compact" | "comfortable";
}

export function DocCommentItem({ comment, actions, size = "compact" }: DocCommentItemProps) {
  const isResolved = comment.resolvedAt !== null;
  const isComfortable = size === "comfortable";

  return (
    <li
      className={cn(
        "border border-border bg-card",
        isComfortable ? "rounded-xl p-4" : "rounded-lg p-3",
        isResolved && (isComfortable ? "opacity-75" : "opacity-70"),
      )}
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium">{comment.authorName}</span>
          <span className="text-[11px] text-muted-foreground">
            {format(new Date(comment.createdAt), "MMM d, yyyy HH:mm")}
          </span>
          {isResolved ? (
            <Badge
              variant="outline"
              className="h-4 border-emerald-500/30 bg-emerald-500/15 px-1.5 text-[10px] text-emerald-700 dark:text-emerald-400"
            >
              Resolved
            </Badge>
          ) : null}
        </div>
        {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
      </div>
      <p
        className={cn(
          "whitespace-pre-wrap leading-relaxed text-foreground/90",
          isComfortable ? "text-sm" : "text-xs",
        )}
      >
        {comment.body}
      </p>
    </li>
  );
}
