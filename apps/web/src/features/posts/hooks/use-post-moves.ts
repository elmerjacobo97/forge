import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { updatePostAction } from "../actions";
import type { Post, PostUpdateInput } from "../types";
import { formatDay } from "../utils/dates";
import { POST_STATUS_LABELS } from "../utils/post-meta";

interface Move {
  post: Post;
  changes: PostUpdateInput;
  /** What the card shows until the server answers. */
  preview: Partial<Post>;
  message: (saved: Post) => string;
  undo: PostUpdateInput;
}

/** Moves posts between days and states: the card moves at once and the toast can undo it. */
export function usePostMoves(serverPosts: Post[]) {
  const [, startMoving] = useTransition();
  const [posts, previewMove] = useOptimistic(
    serverPosts,
    (current, { post, preview }: Pick<Move, "post" | "preview">) =>
      current.map((item) => (item.id === post.id ? { ...item, ...preview } : item)),
  );

  function undoMove(post: Post, undo: PostUpdateInput) {
    startMoving(async () => {
      previewMove({ post, preview: post });
      const result = await updatePostAction(post.id, undo);
      if (!result.ok) toast.error(result.message);
    });
  }

  function move({ post, changes, preview, message, undo }: Move) {
    startMoving(async () => {
      previewMove({ post, preview });
      const result = await updatePostAction(post.id, changes);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(message(result.post), {
        description:
          result.post.status === "published"
            ? "Its date has passed, so it is Published."
            : undefined,
        action: { label: "Undo", onClick: () => undoMove(post, undo) },
      });
    });
  }

  return {
    posts,

    moveToDay(post: Post, date: string) {
      move({
        post,
        changes: { scheduledOn: date },
        preview: { scheduledOn: date },
        message: () => `Post moved to ${formatDay(date)}.`,
        undo: { scheduledOn: post.scheduledOn },
      });
    },

    setScheduled(post: Post, isScheduled: boolean) {
      move({
        post,
        changes: { isScheduled },
        preview: { isScheduled, status: isScheduled ? "scheduled" : "idea" },
        message: (saved) => `Post moved to ${POST_STATUS_LABELS[saved.status]}.`,
        undo: { isScheduled: post.isScheduled },
      });
    },
  };
}
