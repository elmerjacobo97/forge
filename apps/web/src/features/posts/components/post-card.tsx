/* eslint-disable react-hooks/refs -- @dnd-kit exposes refs/listeners that must be applied during render */
import type { ReactNode } from "react";
import { useDraggable } from "@dnd-kit/core";
import { HugeiconsIcon } from "@hugeicons/react";
import { GripVerticalIcon } from "@hugeicons/core-free-icons";

import { cn } from "@/lib/utils";
import type { Post } from "../types";
import { formatSchedule } from "../utils/dates";
import { POST_FORMAT_LABELS, POST_STATUS_DOT } from "../utils/post-meta";
import { PostMenu, type PostMenuHandlers } from "./post-menu";

function PostCardBody({ post, title }: { post: Post; title: ReactNode }) {
  const details = [post.account, post.format ? POST_FORMAT_LABELS[post.format] : null];

  return (
    <>
      <span
        aria-hidden
        className={cn("absolute inset-y-0 left-0 w-0.5", POST_STATUS_DOT[post.status])}
      />
      <div className="min-w-0 pr-6">{title}</div>
      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
        {formatSchedule(post) ?? "No date"}
      </p>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">
        {details.filter(Boolean).join(" · ")}
      </p>
    </>
  );
}

const CARD_CLASS =
  "group relative overflow-hidden rounded-lg border border-input/50 bg-card py-2.5 pr-2.5 pl-6 shadow-xs";
const TITLE_CLASS = "text-left text-[13px] leading-snug font-medium wrap-anywhere";

export function PostCardOverlay({ post }: { post: Post }) {
  return (
    <div className={cn(CARD_CLASS, "cursor-grabbing shadow-lg ring-1 ring-primary/20")}>
      <PostCardBody
        post={post}
        title={<p className={TITLE_CLASS}>{post.title}</p>}
      />
    </div>
  );
}

interface PostCardProps extends PostMenuHandlers {
  post: Post;
  onOpen: (post: Post) => void;
}

export function PostCard({ post, onOpen, ...menuHandlers }: PostCardProps) {
  const isMovable = post.status !== "published";
  const draggable = useDraggable({ id: post.id, disabled: !isMovable });

  return (
    <div
      ref={draggable.setNodeRef}
      className={cn(
        CARD_CLASS,
        "transition-[border-color,box-shadow] duration-200 ease-out hover:border-foreground/15 hover:shadow-sm",
        draggable.isDragging && "opacity-30",
      )}
    >
      {isMovable ? (
        <button
          type="button"
          className="absolute top-2.5 left-1.5 z-10 cursor-grab touch-none p-0.5 text-muted-foreground/50 opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing pointer-coarse:opacity-100"
          {...draggable.attributes}
          {...draggable.listeners}
          aria-label="Drag"
        >
          <HugeiconsIcon
            icon={GripVerticalIcon}
            strokeWidth={2}
            className="size-3"
          />
        </button>
      ) : null}
      <PostCardBody
        post={post}
        title={
          <button
            type="button"
            className={cn(
              TITLE_CLASS,
              "rounded-sm hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            )}
            onClick={() => onOpen(post)}
          >
            {post.title}
          </button>
        }
      />
      <PostMenu
        post={post}
        className="absolute top-1.5 right-1.5 z-10"
        {...menuHandlers}
      />
    </div>
  );
}
