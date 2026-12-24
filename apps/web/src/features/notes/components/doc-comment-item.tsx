"use client";

import type { ReactNode } from "react";
import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { cn } from "@/lib/utils";
import type { DocComment } from "../types";
import type { CommentSection } from "../utils/comment-section";

interface DocCommentItemProps {
  comment: Pick<DocComment, "id" | "authorName" | "body" | "resolvedAt" | "createdAt">;
  /** Leave out where the section is already clear, or for a comment on the whole doc. */
  section?: CommentSection | null;
  actions?: ReactNode;
  size?: "compact" | "comfortable";
}

export function DocCommentItem({
  comment,
  section,
  actions,
  size = "compact",
}: DocCommentItemProps) {
  const isClient = useIsClient();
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
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium">{comment.authorName}</span>
        <span className="text-[11px] text-muted-foreground">
          {/* The server does not know the reader's time zone. */}
          {isClient ? format(new Date(comment.createdAt), "MMM d, yyyy HH:mm") : null}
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
      {section ? (
        <p className="mb-1.5 text-xs text-muted-foreground wrap-anywhere">
          On{" "}
          {section.href ? (
            <a
              href={section.href}
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              {section.title}
            </a>
          ) : (
            <span title="This heading changed after the comment.">{section.title}</span>
          )}
        </p>
      ) : null}
      <p
        className={cn(
          "whitespace-pre-wrap leading-relaxed text-foreground/90",
          isComfortable ? "text-sm" : "text-xs",
        )}
      >
        {comment.body}
      </p>
      {actions ? <div className="mt-2 -ml-2 flex items-center gap-1">{actions}</div> : null}
    </li>
  );
}
