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
import { deleteJournalEntryAction } from "../actions";
import type { JournalEntry } from "../types";

interface DeleteEntryDialogProps {
  entry: JournalEntry;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteEntryDialog({ entry, isOpen, onOpenChange }: DeleteEntryDialogProps) {
  const [isDeleting, startDeleting] = useTransition();

  function confirmDelete() {
    startDeleting(async () => {
      const result = await deleteJournalEntryAction(entry.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Entry deleted successfully!");
      onOpenChange(false);
    });
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent
        onInteractOutside={(event) => event.preventDefault()}
        className="max-w-md"
      >
        <DialogHeader>
          <DialogTitle>Delete entry?</DialogTitle>
          <DialogDescription>This entry will be permanently removed.</DialogDescription>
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
