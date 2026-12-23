"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deletePostAction } from "../actions";
import type { Post } from "../types";

interface DeletePostDialogProps {
  post: Post | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeletePostDialog({ post, open, onOpenChange }: DeletePostDialogProps) {
  const [isDeleting, startDeleting] = useTransition();

  function confirmDelete(postId: string) {
    startDeleting(async () => {
      const result = await deletePostAction(postId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("Post deleted.");
      onOpenChange(false);
    });
  }

  return (
    <Dialog
      disablePointerDismissal
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete post?</DialogTitle>
          <DialogDescription>
            {post ? `"${post.title}" will be permanently removed from Forge.` : null}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={isDeleting || !post}
            onClick={() => post && confirmDelete(post.id)}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
