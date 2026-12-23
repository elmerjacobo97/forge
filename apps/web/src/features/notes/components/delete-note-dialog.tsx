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
import { deleteNoteAction } from "../actions";
import type { Note } from "../types";

interface DeleteNoteDialogProps {
  note: Note;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** True once deletion starts, false again only if it fails. */
  onDeletingChange?: (isDeleting: boolean) => void;
}

export function DeleteNoteDialog({
  note,
  isOpen,
  onOpenChange,
  onDeletingChange,
}: DeleteNoteDialogProps) {
  const [isDeleting, startDeleting] = useTransition();

  function confirmDelete() {
    onDeletingChange?.(true);
    startDeleting(async () => {
      const result = await deleteNoteAction(note.id, note.projectId);
      if (!result.ok) {
        onDeletingChange?.(false);
        toast.error(result.message);
        return;
      }

      toast.success("Doc deleted successfully!");
      onOpenChange(false);
    });
  }

  return (
    <Dialog
      disablePointerDismissal
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete note?</DialogTitle>
          <DialogDescription>{`"${note.title}" will be permanently removed.`}</DialogDescription>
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
            onClick={confirmDelete}
            disabled={isDeleting}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
