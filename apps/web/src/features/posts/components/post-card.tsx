/* eslint-disable react-hooks/refs -- @dnd-kit exposes refs/listeners that must be applied during render */
import { useEffect, useRef, type ReactNode } from "react";
import { useDraggable } from "@dnd-kit/core";

import { cn } from "@/lib/utils";
import type { Post } from "../types";
import { formatSchedule } from "../utils/dates";
import { POST_FORMAT_LABELS } from "../utils/post-meta";
import { PostMenu, type PostMenuHandlers } from "./post-menu";

function PostCardBody({
  post,
  title,
  action,
}: {
  post: Post;
  title: ReactNode;
  action: ReactNode;
}) {
  const details = [post.account, post.format ? POST_FORMAT_LABELS[post.format] : null];

  return (
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-2">
        {title}
        {action}
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
        {formatSchedule(post) ?? "No date"}
      </p>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">
        {details.filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}

const CARD_CLASS =
  "group relative overflow-hidden rounded-lg border border-input/50 bg-card px-3 py-2.5 shadow-xs";
const TITLE_CLASS = "min-w-0 flex-1 text-left text-[13px] leading-snug font-medium wrap-anywhere";

export function PostCardOverlay({ post }: { post: Post }) {
  return (
    <div className={cn(CARD_CLASS, "cursor-grabbing shadow-lg ring-1 ring-primary/20")}>
      <PostCardBody
        post={post}
        title={<p className={TITLE_CLASS}>{post.title}</p>}
        action={
          <span
            aria-hidden
            className="-my-1 -mr-1.5 size-8 shrink-0"
          />
        }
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
  const wasDraggingRef = useRef(false);

  useEffect(() => {
    if (draggable.isDragging) {
      wasDraggingRef.current = true;
      return;
    }
    if (!wasDraggingRef.current) return;

    const frame = requestAnimationFrame(() => {
      wasDraggingRef.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [draggable.isDragging]);

  return (
    <div
      ref={draggable.setNodeRef}
      onPointerDown={
        isMovable
          ? (event) => {
              draggable.listeners?.onPointerDown?.(event);
            }
          : undefined
      }
      className={cn(
        CARD_CLASS,
        "transition-[border-color,box-shadow] duration-200 ease-out hover:border-foreground/15 hover:shadow-sm",
        isMovable ? "cursor-grab touch-none active:cursor-grabbing" : "cursor-pointer",
        draggable.isDragging && "opacity-30",
      )}
    >
      <PostCardBody
        post={post}
        title={
          /* The ::after layer makes the whole card clickable without nesting buttons. */
          <button
            type="button"
            className={cn(
              TITLE_CLASS,
              "outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset",
              isMovable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
            )}
            onClick={() => {
              if (wasDraggingRef.current) return;
              onOpen(post);
            }}
          >
            {post.title}
          </button>
        }
        action={
          <PostMenu
            post={post}
            className="relative z-10 -my-1 -mr-1.5 shrink-0"
            {...menuHandlers}
          />
        }
      />
    </div>
  );
}
