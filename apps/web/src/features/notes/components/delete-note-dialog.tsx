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
import type { DocSummary } from "../types";
import { useDocs } from "./docs-provider";

interface DeleteNoteDialogProps {
  note: DocSummary;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteNoteDialog({ note, isOpen, onOpenChange }: DeleteNoteDialogProps) {
  const { setDeletingDocId } = useDocs();
  const [isDeleting, startDeleting] = useTransition();

  function confirmDelete() {
    setDeletingDocId(note.id);
    startDeleting(async () => {
      const result = await deleteNoteAction(note.id, note.projectId);
      if (!result.ok) {
        setDeletingDocId(null);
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
      <DialogContent>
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
