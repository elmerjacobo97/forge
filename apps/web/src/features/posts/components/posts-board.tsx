"use client";

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { boardCollisionDetection } from "@/lib/board-collision";
import { cn } from "@/lib/utils";
import { POST_STATUSES, type Post, type PostStatus } from "../types";
import { POST_STATUS_LABELS } from "../utils/post-meta";
import { PostCard, PostCardOverlay } from "./post-card";
import type { PostMenuHandlers } from "./post-menu";

const COLUMN_ACCENT: Record<PostStatus, string> = {
  idea: "border-t-slate-400",
  scheduled: "border-t-sky-400",
  published: "border-t-emerald-400",
};

const EMPTY_TEXT: Record<PostStatus, string> = {
  idea: "No ideas",
  scheduled: "Nothing scheduled",
  published: "Scheduled posts move here when their date passes",
};

interface PostsBoardProps extends PostMenuHandlers {
  posts: Post[];
  hasMorePublished: boolean;
  isLoading: boolean;
  onOpen: (post: Post) => void;
  onLoadMore: () => void;
}

type PostsColumnProps = Omit<PostsBoardProps, "hasMorePublished"> & {
  status: PostStatus;
  hasMore: boolean;
};

function PostsColumn({
  status,
  posts,
  hasMore,
  isLoading,
  onLoadMore,
  ...cardHandlers
}: PostsColumnProps) {
  // Published depends on the date, so a post cannot be dropped there.
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: status === "published" });

  return (
    <section
      ref={setNodeRef}
      aria-label={POST_STATUS_LABELS[status]}
      className={cn(
        "flex h-full w-72 shrink-0 flex-col rounded-xl border border-t-2 border-input/40 bg-muted/20 transition-colors duration-150 lg:w-auto lg:min-w-72 lg:flex-1",
        COLUMN_ACCENT[status],
        isOver && "bg-muted/45",
      )}
    >
      <div className="flex items-center gap-2 px-3 py-2">
        <h2 className="text-xs font-semibold">{POST_STATUS_LABELS[status]}</h2>
        <Badge
          variant="secondary"
          className="h-4 px-1.5 text-[10px]"
        >
          {hasMore ? `${posts.length}+` : posts.length}
        </Badge>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex min-h-full flex-col gap-2 p-2">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              {...cardHandlers}
            />
          ))}
          {posts.length === 0 ? (
            <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border/50 px-3 text-center text-xs text-muted-foreground">
              {isOver ? "Drop here" : EMPTY_TEXT[status]}
            </div>
          ) : null}
          {hasMore ? (
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs text-muted-foreground"
              disabled={isLoading}
              onClick={onLoadMore}
            >
              {isLoading ? "Loading posts..." : "Load more"}
            </Button>
          ) : null}
        </div>
      </ScrollArea>
    </section>
  );
}

export function PostsBoard({ posts, hasMorePublished, ...columnProps }: PostsBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const activePost = posts.find((post) => post.id === activeId);

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const post = posts.find(({ id }) => id === active.id);
    if (!post || !over || over.id === post.status) return;
    columnProps.onSetScheduled(post, over.id === "scheduled");
  }

  return (
    <DndContext
      id="posts-board-dnd"
      sensors={sensors}
      collisionDetection={boardCollisionDetection}
      onDragStart={({ active }) => setActiveId(String(active.id))}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-1">
        {POST_STATUSES.map((status) => (
          <PostsColumn
            key={status}
            status={status}
            posts={posts.filter((post) => post.status === status)}
            hasMore={status === "published" && hasMorePublished}
            {...columnProps}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {activePost ? <PostCardOverlay post={activePost} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
