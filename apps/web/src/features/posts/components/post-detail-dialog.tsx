"use client";

import { useRef } from "react";
import { postForgeUrl } from "@forge/core";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link01Icon, PencilEdit01Icon, Tick02Icon } from "@hugeicons/core-free-icons";

import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCopyWithToast } from "../hooks/use-copy-with-toast";
import type { Post } from "../types";
import { formatSchedule } from "../utils/dates";
import { POST_BLOG_STATUS_LABELS, POST_FORMAT_LABELS } from "../utils/post-meta";
import { CopyField } from "./copy-field";
import { PostMenu, type PostMenuHandlers } from "./post-menu";
import { PostStatusBadge } from "./post-status-badge";

function getDetails(post: Post): { label: string; value: string }[] {
  const details: [string, string | number | null][] = [
    ["Format", post.format && POST_FORMAT_LABELS[post.format]],
    ["Music", post.music],
    ["Keyword", post.keyword],
    ["Context", post.context],
    ["Pillar", post.pillar],
    ["Category", post.category],
    ["Goal", post.goal],
    ["Blog", post.blogStatus === "none" ? null : POST_BLOG_STATUS_LABELS[post.blogStatus]],
    ["Views", post.views],
    ["Likes", post.likes],
    ["Comments", post.comments],
    ["Shares", post.shares],
  ];
  return details.flatMap(([label, value]) =>
    value === null ? [] : [{ label, value: value.toLocaleString("en-US") }],
  );
}

function CopyLinkButton({ post }: { post: Post }) {
  const { copied, copyWithToast } = useCopyWithToast();

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => void copyWithToast("Link", postForgeUrl(post))}
    >
      <HugeiconsIcon
        icon={copied ? Tick02Icon : Link01Icon}
        strokeWidth={2}
      />
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}

function PostDetailBody({ post }: { post: Post }) {
  const details = getDetails(post);
  const hasCopyText = post.postTitle || post.caption || post.pinnedComment;

  return (
    <div className="flex flex-col gap-4">
      {post.postTitle ? (
        <CopyField
          label="Title"
          text={post.postTitle}
        />
      ) : null}
      {post.caption ? (
        <CopyField
          label="Description"
          text={post.caption}
        />
      ) : null}
      {post.pinnedComment ? (
        <CopyField
          label="Pinned comment"
          text={post.pinnedComment}
        />
      ) : null}
      {hasCopyText ? null : (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
          No TikTok text yet. Edit the post to add it.
        </p>
      )}
      {post.assetPath ? (
        <CopyField
          label="File path"
          text={post.assetPath}
        />
      ) : null}
      {details.length > 0 ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
          {details.map(({ label, value }) => (
            <div
              key={label}
              className="min-w-0"
            >
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {post.sourceUrl ? (
        <a
          href={post.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="truncate text-sm underline underline-offset-4"
        >
          {post.sourceUrl}
        </a>
      ) : null}
      {post.notes ? (
        <section>
          <h3 className="mb-1 text-xs font-medium text-muted-foreground">Notes</h3>
          <Markdown content={post.notes} />
        </section>
      ) : null}
    </div>
  );
}

interface PostDetailDialogProps extends PostMenuHandlers {
  post: Post | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PostDetailDialog({
  post,
  open,
  onOpenChange,
  ...menuHandlers
}: PostDetailDialogProps) {
  const bodyRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent
        initialFocus={bodyRef}
        className="max-h-[90dvh] grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-4 overflow-hidden sm:max-w-xl"
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="wrap-anywhere">{post?.title ?? "Post"}</DialogTitle>
          <DialogDescription>
            {post ? [post.account, formatSchedule(post) ?? "No date"].join(" · ") : null}
          </DialogDescription>
          {post ? (
            <div className="-mr-8 flex items-center justify-between gap-2 pt-1">
              <PostStatusBadge status={post.status} />
              <CopyLinkButton post={post} />
            </div>
          ) : null}
        </DialogHeader>

        <div
          ref={bodyRef}
          tabIndex={-1}
          className="-mx-6 min-h-0 overflow-y-auto px-6 outline-none"
        >
          {post ? <PostDetailBody post={post} /> : null}
        </div>

        {post ? (
          <DialogFooter className="flex-row items-center justify-end">
            <PostMenu
              post={post}
              className="mr-auto"
              {...menuHandlers}
            />
            <Button
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            <Button onClick={() => menuHandlers.onEdit(post)}>
              <HugeiconsIcon
                icon={PencilEdit01Icon}
                strokeWidth={2}
              />
              Edit
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
