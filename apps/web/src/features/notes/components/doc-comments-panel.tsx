"use client";

import { useTransition } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle01Icon, Delete02Icon, Message01Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteCommentAction, resolveCommentAction } from "../actions";
import type { DocComment } from "../types";
import { getCommentSection } from "../utils/comment-section";
import type { TocHeading } from "../utils/extract-headings";
import { DocCommentItem } from "./doc-comment-item";

interface DocCommentsPanelProps {
  comments: DocComment[];
  /** Headings on screen, so a comment can link to its section. */
  headings: TocHeading[];
  projectId: string | null;
  shareToken?: string | null;
}

export function DocCommentsPanel({
  comments,
  headings,
  projectId,
  shareToken,
}: DocCommentsPanelProps) {
  const [isPending, startTransition] = useTransition();

  function handleResolveToggle(comment: DocComment) {
    const nextResolved = comment.resolvedAt === null;
    startTransition(async () => {
      const result = await resolveCommentAction(comment.id, nextResolved, projectId, shareToken);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(nextResolved ? "Comment resolved." : "Comment reopened.");
    });
  }

  function handleDelete(commentId: string) {
    startTransition(async () => {
      const result = await deleteCommentAction(commentId, projectId, shareToken);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("Comment deleted.");
    });
  }

  const openCount = comments.filter((c) => c.resolvedAt === null).length;

  return (
    <section
      aria-label="Document comments"
      className="order-first max-h-80 shrink-0 overflow-y-auto border-b border-border bg-muted/20 p-4 lg:order-none lg:max-h-none lg:w-80 lg:border-b-0 lg:border-l"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HugeiconsIcon
            icon={Message01Icon}
            strokeWidth={2}
            className="size-4 text-muted-foreground"
          />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Comments
          </h2>
          <Badge
            variant="secondary"
            className="h-4 px-1.5 font-mono text-[10px]"
          >
            {comments.length}
          </Badge>
          {openCount > 0 ? (
            <span className="text-[11px] text-muted-foreground">{openCount} open</span>
          ) : null}
        </div>
      </div>

      {comments.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No comments yet. Share this doc to collect client feedback.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {comments.map((comment) => {
            const isResolved = comment.resolvedAt !== null;
            return (
              <DocCommentItem
                key={comment.id}
                comment={comment}
                section={getCommentSection(comment, headings)}
                actions={
                  <>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => handleResolveToggle(comment)}
                    >
                      <HugeiconsIcon
                        icon={CheckmarkCircle01Icon}
                        strokeWidth={2}
                        className="size-3"
                      />
                      {isResolved ? "Reopen" : "Resolve"}
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="size-6 text-muted-foreground hover:text-destructive"
                      disabled={isPending}
                      aria-label={`Delete comment by ${comment.authorName}`}
                      onClick={() => handleDelete(comment.id)}
                    >
                      <HugeiconsIcon
                        icon={Delete02Icon}
                        strokeWidth={2}
                        className="size-3"
                      />
                    </Button>
                  </>
                }
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}
