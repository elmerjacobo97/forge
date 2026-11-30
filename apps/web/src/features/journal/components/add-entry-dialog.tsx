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
import { createJournalEntryAction } from "../actions";
import { NO_PROJECT, journalFormSchema, type JournalFormValues } from "../schemas/journal-schema";
import type { JournalProject } from "../types";
import { projectIdFromValue } from "../utils/journal-form";
import { EntryFormFields, type EntryFormApi } from "./entry-form-fields";

interface AddEntryDialogProps {
  date: string;
  defaultProjectId?: string;
  projects: JournalProject[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddEntryDialog({
  date,
  defaultProjectId,
  projects,
  isOpen,
  onOpenChange,
}: AddEntryDialogProps) {
  const [isSaving, startSaving] = useTransition();

  const form = useForm({
    defaultValues: {
      entryDate: date,
      kind: "other",
      body: "",
      projectId: defaultProjectId ?? NO_PROJECT,
    },
    validators: { onSubmit: journalFormSchema },
    onSubmit: async ({ value }) => {
      addEntry(value as JournalFormValues);
    },
  });

  function addEntry(data: JournalFormValues) {
    startSaving(async () => {
      const result = await createJournalEntryAction({
        entryDate: data.entryDate,
        kind: data.kind,
        body: data.body,
        projectId: projectIdFromValue(data.projectId),
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Entry added successfully!");
      onOpenChange(false);
      form.reset();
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
          <DialogTitle>Add Entry</DialogTitle>
          <DialogDescription>
            Log one line about your day. You can change the date.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-4 min-h-0 max-h-[55vh] overflow-y-auto px-4 py-1">
          <form
            id="form-add-entry"
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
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
            form="form-add-entry"
            disabled={isSaving}
          >
            Save Entry
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
