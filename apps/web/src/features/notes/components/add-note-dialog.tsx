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
import { tagsFromString } from "@/lib/tags";
import { createNoteAction } from "../actions";
import { NO_PROJECT, NO_STATUS, noteSchema, type NoteSchema } from "../schemas/note-schema";
import type { DocStatus, NoteProject } from "../types";
import { projectIdFromValue } from "../utils/note-form";
import { NoteFormFields, type NoteFormApi } from "./note-form-fields";

interface AddNoteDialogProps {
  projects: NoteProject[];
  defaultProjectId?: string;
  lockedProjectId?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (id: string) => void;
}

export function AddNoteDialog({
  projects,
  defaultProjectId,
  lockedProjectId,
  isOpen,
  onOpenChange,
  onCreated,
}: AddNoteDialogProps) {
  const [isSaving, startSaving] = useTransition();

  const initialProject = lockedProjectId ?? defaultProjectId ?? NO_PROJECT;

  const form = useForm({
    defaultValues: {
      title: "",
      content: "",
      tagsString: "",
      projectId: initialProject,
      kind: "note" as NoteSchema["kind"],
      status: NO_STATUS,
    },
    validators: { onSubmit: noteSchema },
    onSubmit: async ({ value }) => {
      addNote(value as NoteSchema);
    },
  });

  function addNote(data: NoteSchema) {
    startSaving(async () => {
      const explicitStatus: DocStatus | undefined =
        data.status === NO_STATUS ? undefined : (data.status as DocStatus);

      const result = await createNoteAction({
        title: data.title,
        content: data.content,
        tags: tagsFromString(data.tagsString),
        projectId: lockedProjectId ?? projectIdFromValue(data.projectId),
        kind: data.kind,
        status: explicitStatus,
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Doc created.");
      onOpenChange(false);
      form.reset();
      if (result.id) {
        onCreated?.(result.id);
      }
    });
  }

  return (
    <Dialog
      disablePointerDismissal
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent
        className="max-h-[90vh] max-w-lg grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden"
        style={{ pointerEvents: "auto" }}
      >
        <DialogHeader>
          <DialogTitle>New Doc</DialogTitle>
          <DialogDescription>
            Create a spec, note, meeting summary, or architecture decision.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-4 min-h-0 max-h-[55vh] overflow-y-auto px-4 py-1">
          <form
            id="form-add-note"
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              form.handleSubmit();
            }}
          >
            <NoteFormFields
              form={form as unknown as NoteFormApi}
              projects={projects}
              lockedProjectId={lockedProjectId}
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
            form="form-add-note"
            disabled={isSaving}
          >
            Create Doc
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
