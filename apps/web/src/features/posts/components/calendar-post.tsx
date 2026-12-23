import type { ComponentProps } from "react";
import { useDraggable } from "@dnd-kit/core";

import { cn } from "@/lib/utils";
import type { Post } from "../types";
import { POST_STATUS_LABELS } from "../utils/post-meta";
import { PostStatusDot } from "./post-status-badge";

/** One post inside a calendar day. An idea has a dashed border because it is not ready. */
export function CalendarPost({
  post,
  showAccount,
  className,
  ...props
}: { post: Post; showAccount: boolean } & ComponentProps<"button">) {
  const details = [post.scheduledTime, showAccount ? post.account : null].filter(Boolean);

  return (
    <button
      type="button"
      title={post.title}
      className={cn(
        "flex w-full min-w-0 flex-col gap-0.5 rounded-md border border-input/60 bg-card px-1.5 py-1 text-left text-xs shadow-xs transition-colors hover:border-foreground/20 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        post.status === "idea" && "border-dashed bg-transparent shadow-none",
        post.status === "published" && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      <span className="flex w-full min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
        <PostStatusDot status={post.status} />
        <span className="sr-only">{POST_STATUS_LABELS[post.status]}</span>
        <span className="truncate tabular-nums">
          {details.length > 0 ? details.join(" · ") : POST_STATUS_LABELS[post.status]}
        </span>
      </span>
      <span className="line-clamp-2 w-full leading-snug font-medium wrap-anywhere">
        {post.title}
      </span>
    </button>
  );
}

export function DraggableCalendarPost({
  post,
  showAccount,
  onOpen,
}: {
  post: Post;
  showAccount: boolean;
  onOpen: (post: Post) => void;
}) {
  const isMovable = post.status !== "published";
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: post.id,
    disabled: !isMovable,
  });

  return (
    <CalendarPost
      ref={setNodeRef}
      post={post}
      showAccount={showAccount}
      onClick={() => onOpen(post)}
      className={cn(isMovable && "cursor-grab touch-manipulation", isDragging && "opacity-30")}
      {...listeners}
    />
  );
}
