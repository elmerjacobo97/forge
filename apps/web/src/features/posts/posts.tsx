"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { DeletePostDialog } from "./components/delete-post-dialog";
import { PostDetailDialog } from "./components/post-detail-dialog";
import { PostFormDialog } from "./components/post-form-dialog";
import type { PostMenuHandlers } from "./components/post-menu";
import { PostsBoard } from "./components/posts-board";
import { PostsCalendar } from "./components/posts-calendar";
import { PostsRealtimeRefresh } from "./components/posts-realtime-refresh";
import { PostsToolbar } from "./components/posts-toolbar";
import { PUBLISHED_POSTS_PAGE_SIZE } from "./config";
import { usePostMoves } from "./hooks/use-post-moves";
import { buildPostsQuery, type PostFilters, type PostView } from "./schemas/post-filters";
import type { Post, PostFields } from "./types";
import { formatMonth, toMonth } from "./utils/dates";

/** The screen without the app header and page padding, so each column scrolls on its own. */
const BOARD_HEIGHT_CLASS = "h-[calc(100svh-6rem)]";

interface PostsProps {
  userId: string;
  posts: Post[];
  hasMorePublished: boolean;
  /** The post named in the URL, which may be outside the month on screen. */
  linkedPost: Post | null;
  accounts: string[];
  filters: PostFilters;
  today: string;
}

type OpenDialog = "detail" | "form" | "delete" | null;

export function Posts({
  userId,
  posts: serverPosts,
  hasMorePublished,
  linkedPost,
  accounts,
  filters,
  today,
}: PostsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isNavigating, startNavigating] = useTransition();
  const { posts, moveToDay, setScheduled } = usePostMoves(serverPosts);

  // The URL decides, because Next reuses the cached page when the same link is opened again.
  const linkedId = useSearchParams().get("post");
  const linked = linkedPost?.id === linkedId ? linkedPost : null;
  const [prevLinkedId, setPrevLinkedId] = useState(linked?.id);
  const [dialog, setDialog] = useState<OpenDialog>(linked ? "detail" : null);
  // Kept after closing, so the dialog does not go blank while it fades out.
  const [selectedPost, setSelectedPost] = useState<Post | null>(linked);
  const [formPreset, setFormPreset] = useState<Partial<PostFields>>({});

  if (linked?.id !== prevLinkedId) {
    setPrevLinkedId(linked?.id);
    if (linked) openDialog("detail", linked);
  }

  const currentMonth = toMonth(today);
  const currentPost = posts.find((post) => post.id === selectedPost?.id) ?? selectedPost;
  const showAccount = filters.account === "all";
  const hasFilters = filters.q !== "" || !showAccount || filters.status !== "all";

  function openDialog(name: OpenDialog, post: Post | null) {
    setSelectedPost(post);
    setDialog(name);
  }

  function closeDialog() {
    setDialog(null);
    const params = new URLSearchParams(window.location.search);
    if (!params.has("post")) return;
    params.delete("post");
    window.history.replaceState(null, "", params.size > 0 ? `${pathname}?${params}` : pathname);
  }

  function handleOpenChange(open: boolean) {
    if (!open) closeDialog();
  }

  function applyFilters(patch: Partial<PostFilters>) {
    const query = buildPostsQuery({ ...filters, ...patch }, currentMonth);
    startNavigating(() => {
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  function openForm(post: Post | null, preset: Partial<PostFields> = {}) {
    closeDialog();
    setFormPreset(preset);
    openDialog("form", post);
  }

  function openNewPost(preset: Partial<PostFields> = {}) {
    openForm(null, { account: showAccount ? accounts[0] : filters.account, ...preset });
  }

  const menuHandlers: PostMenuHandlers = {
    onEdit: (post) => openForm(post),
    onDelete: (post) => {
      closeDialog();
      openDialog("delete", post);
    },
    onSetScheduled: (post, isScheduled) => {
      // A scheduled post needs a date, so ask for it instead of failing.
      if (isScheduled && !post.scheduledOn) openForm(post, { isScheduled });
      else setScheduled(post, isScheduled);
    },
  };

  return (
    <Tabs
      value={filters.view}
      onValueChange={(view) => applyFilters({ view: view as PostView })}
      className={cn("min-h-0 gap-4", filters.view === "board" ? BOARD_HEIGHT_CLASS : "flex-1")}
    >
      <PostsRealtimeRefresh userId={userId} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-pixel text-xl tracking-tight">Posts</h1>
          <p className="text-xs text-muted-foreground">
            Plan, prepare, and copy your TikTok posts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <TabsList className="group-data-horizontal/tabs:h-8">
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="board">Board</TabsTrigger>
          </TabsList>
          <Button
            size="sm"
            onClick={() => openNewPost()}
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
            />
            New post
          </Button>
        </div>
      </div>

      <PostsToolbar
        filters={filters}
        accounts={accounts}
        currentMonth={currentMonth}
        isLoading={isNavigating}
        onChange={applyFilters}
      />

      <TabsContent
        value="calendar"
        aria-busy={isNavigating}
        className={cn("flex flex-col gap-3 transition-opacity", isNavigating && "opacity-60")}
      >
        {posts.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
            {hasFilters
              ? `No posts match in ${formatMonth(filters.month)}.`
              : `No posts in ${formatMonth(filters.month)}.`}
            {filters.q ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => applyFilters({ view: "board" })}
              >
                Search all dates
              </Button>
            ) : null}
          </div>
        ) : null}
        <PostsCalendar
          posts={posts}
          month={filters.month}
          today={today}
          showAccount={showAccount}
          onOpen={(post) => openDialog("detail", post)}
          onAdd={(date) => openNewPost({ scheduledOn: date })}
          onMoveToDay={moveToDay}
        />
      </TabsContent>

      <TabsContent
        value="board"
        aria-busy={isNavigating}
        className={cn("flex min-h-0 flex-col transition-opacity", isNavigating && "opacity-60")}
      >
        <PostsBoard
          posts={posts}
          hasMorePublished={hasMorePublished}
          isLoading={isNavigating}
          onOpen={(post) => openDialog("detail", post)}
          onLoadMore={() =>
            applyFilters({ published: filters.published + PUBLISHED_POSTS_PAGE_SIZE })
          }
          {...menuHandlers}
        />
      </TabsContent>

      <PostDetailDialog
        post={currentPost}
        open={dialog === "detail"}
        onOpenChange={handleOpenChange}
        {...menuHandlers}
      />
      <PostFormDialog
        post={selectedPost}
        preset={formPreset}
        accounts={accounts}
        open={dialog === "form"}
        onOpenChange={handleOpenChange}
        onSaved={closeDialog}
      />
      <DeletePostDialog
        post={selectedPost}
        open={dialog === "delete"}
        onOpenChange={handleOpenChange}
      />
    </Tabs>
  );
}
