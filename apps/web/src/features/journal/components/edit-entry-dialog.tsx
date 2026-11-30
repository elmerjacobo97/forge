import { useTransition } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useForm } from "@tanstack/react-form";
import { updateJournalEntryAction } from "../actions";
import { journalFormSchema, type JournalFormValues } from "../schemas/journal-schema";
import type { JournalEntry, JournalProject } from "../types";
import { projectIdFromValue, projectValueFromId } from "../utils/journal-form";
import { EntryFormFields, type EntryFormApi } from "./entry-form-fields";

interface EditEntryDialogProps {
  entry: JournalEntry;
  projects: JournalProject[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditEntryDialog({ entry, projects, isOpen, onOpenChange }: EditEntryDialogProps) {
  const [isSaving, startSaving] = useTransition();

  const form = useForm({
    defaultValues: {
      entryDate: entry.entryDate,
      kind: entry.kind,
      body: entry.body,
      projectId: projectValueFromId(entry.projectId),
    },
    validators: { onSubmit: journalFormSchema },
    onSubmit: async ({ value }) => {
      saveEntry(value as JournalFormValues);
    },
  });

  function saveEntry(data: JournalFormValues) {
    startSaving(async () => {
      const result = await updateJournalEntryAction(entry.id, {
        entryDate: data.entryDate,
        kind: data.kind,
        body: data.body,
        projectId: projectIdFromValue(data.projectId),
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Entry updated successfully!");
      onOpenChange(false);
    });
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent
        className="max-h-[90vh] max-w-lg grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden"
        style={{ pointerEvents: "auto" }}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Edit Entry</DialogTitle>
          <DialogDescription>Update this entry. Changes save immediately.</DialogDescription>
        </DialogHeader>

        <div className="-mx-4 min-h-0 max-h-[55vh] overflow-y-auto px-4 py-1">
          <form
            id="form-edit-entry"
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              form.handleSubmit();
            }}
          >
            <EntryFormFields
              form={form as unknown as EntryFormApi}
              projects={projects}
            />
          </form>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="form-edit-entry"
            disabled={isSaving}
          >
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
