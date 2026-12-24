"use client";

import type { DocSection } from "@forge/core";
import { HugeiconsIcon } from "@hugeicons/react";
import { Message01Icon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { SharedDoc } from "../types";
import { DocCommentItem } from "./doc-comment-item";
import { DocPublicCommentForm } from "./doc-public-comment-form";

interface DocSectionCommentsProps {
  token: string;
  section: DocSection;
  comments: SharedDoc["comments"];
}

/** Button next to a heading that opens the comments of that section. */
export function DocSectionComments({ token, section, comments }: DocSectionCommentsProps) {
  const openCount = comments.filter((comment) => comment.resolvedAt === null).length;

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="shrink-0 gap-1 px-2 font-mono text-xs text-muted-foreground"
            aria-label={`Comment on ${section.title}${openCount > 0 ? `, ${openCount} open` : ""}`}
          />
        }
      >
        <HugeiconsIcon
          icon={Message01Icon}
          strokeWidth={2}
          className="size-4"
        />
        {openCount > 0 ? openCount : null}
      </DialogTrigger>
      <DialogContent className="gap-4 sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle className="leading-snug wrap-anywhere">{section.title}</DialogTitle>
          <DialogDescription>Comments on this section.</DialogDescription>
        </DialogHeader>

        {comments.length > 0 ? (
          <ul className="space-y-3">
            {comments.map((comment) => (
              <DocCommentItem
                key={comment.id}
                comment={comment}
              />
            ))}
          </ul>
        ) : null}

        <DocPublicCommentForm
          token={token}
          sectionId={section.id}
        />
      </DialogContent>
    </Dialog>
  );
}
