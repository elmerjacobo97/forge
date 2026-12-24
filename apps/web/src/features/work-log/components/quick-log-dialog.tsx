"use client";

import { useState, useTransition } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createWorkLogAction, updateWorkLogAction } from "../actions";
import { parseParticipantsInput } from "../schemas/work-log";
import {
  WORK_LOG_DURATION_PRESETS,
  WORK_LOG_KINDS,
  WORK_LOG_KIND_LABELS,
  WORK_LOG_NO_PROJECT_VALUE,
} from "../types";
import type { WorkLog, WorkLogKind, WorkLogProjectOption } from "../types";

function toLocalDateTimeValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export interface QuickLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: WorkLogProjectOption[];
  editEntry?: WorkLog | null;
  onSaved?: () => void;
}

export function QuickLogDialog({
  open,
  onOpenChange,
  projects,
  editEntry = null,
  onSaved,
}: QuickLogDialogProps) {
  const [summary, setSummary] = useState("");
  const [kind, setKind] = useState<WorkLogKind>("other");
  const [projectId, setProjectId] = useState<string>(WORK_LOG_NO_PROJECT_VALUE);
  const [durationText, setDurationText] = useState("");
  const [participantsText, setParticipantsText] = useState("");
  const [notes, setNotes] = useState("");
  const [occurredAtLocal, setOccurredAtLocal] = useState(() => toLocalDateTimeValue(new Date()));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [prevSyncKey, setPrevSyncKey] = useState<string | null>(null);

  const syncKey = open ? (editEntry?.id ?? "__new__") : null;
  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (open) {
      setError(null);
      if (editEntry) {
        setSummary(editEntry.summary);
        setKind(editEntry.kind);
        setProjectId(editEntry.projectId ?? WORK_LOG_NO_PROJECT_VALUE);
        setDurationText(editEntry.durationMinutes !== null ? String(editEntry.durationMinutes) : "");
        setParticipantsText(editEntry.participants.join(", "));
        setNotes(editEntry.notes ?? "");
        setOccurredAtLocal(toLocalDateTimeValue(new Date(editEntry.occurredAt)));
      } else {
        setSummary("");
        setKind("other");
        setProjectId(WORK_LOG_NO_PROJECT_VALUE);
        setDurationText("");
        setParticipantsText("");
        setNotes("");
        setOccurredAtLocal(toLocalDateTimeValue(new Date()));
      }
    }
  }

  function handlePresetClick(minutes: number) {
    setDurationText((current) => (current === String(minutes) ? "" : String(minutes)));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    let durationMinutes: number | null = null;
    if (durationText.trim() !== "") {
      const parsed = Number(durationText.trim());
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1440) {
        setError("Duration must be a whole number between 1 and 1440 minutes.");
        return;
      }
      durationMinutes = parsed;
    }

    let occurredAt: string | undefined;
    if (occurredAtLocal.trim() !== "") {
      const parsedDate = new Date(occurredAtLocal);
      if (Number.isNaN(parsedDate.getTime())) {
        setError("Occurred time must be a valid date and time.");
        return;
      }
      if (parsedDate.getTime() > Date.now() + 60_000) {
        setError("Occurred time cannot be in the future.");
        return;
      }
      occurredAt = parsedDate.toISOString();
    }

    const payload = {
      summary: summary.trim(),
      kind,
      projectId: projectId === WORK_LOG_NO_PROJECT_VALUE ? null : projectId,
      durationMinutes,
      participants: parseParticipantsInput(participantsText),
      notes: notes.trim() === "" ? null : notes.trim(),
      occurredAt,
    };

    startTransition(async () => {
      const result = editEntry
        ? await updateWorkLogAction(editEntry.id, payload)
        : await createWorkLogAction(payload);

      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }

      toast.success(editEntry ? "Work log updated." : "Work log saved.");
      onOpenChange(false);
      onSaved?.();
    });
  }

  const maxDateTime = toLocalDateTimeValue(new Date());

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editEntry ? "Edit work log" : "Log work"}</DialogTitle>
          <DialogDescription>
            Record off-ticket activity like meetings, reviews, support, or milestones.
          </DialogDescription>
        </DialogHeader>

        <form
          id="quick-log-form"
          onSubmit={handleSubmit}
          className="-m-1 min-h-0 space-y-4 overflow-y-auto p-1"
        >
          <div className="space-y-1.5">
            <Label htmlFor="work-log-summary">Summary</Label>
            <Input
              id="work-log-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Weekly sync with product team"
              required
              minLength={2}
              maxLength={240}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="work-log-kind">Kind</Label>
              <Select
                value={kind}
                items={WORK_LOG_KINDS.map((item) => ({
                  value: item,
                  label: WORK_LOG_KIND_LABELS[item],
                }))}
                onValueChange={(value) => {
                  if (value) setKind(value as WorkLogKind);
                }}
              >
                <SelectTrigger
                  id="work-log-kind"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WORK_LOG_KINDS.map((item) => (
                    <SelectItem
                      key={item}
                      value={item}
                    >
                      {WORK_LOG_KIND_LABELS[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="work-log-project">Project</Label>
              <Select
                value={projectId}
                items={[
                  { value: WORK_LOG_NO_PROJECT_VALUE, label: "No project (General)" },
                  ...projects.map((project) => ({ value: project.id, label: project.name })),
                ]}
                onValueChange={(value) => {
                  if (value) setProjectId(value);
                }}
              >
                <SelectTrigger
                  id="work-log-project"
                  className="w-full"
                >
                  <SelectValue placeholder="No project (General)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={WORK_LOG_NO_PROJECT_VALUE}>No project (General)</SelectItem>
                  {projects.map((project) => (
                    <SelectItem
                      key={project.id}
                      value={project.id}
                    >
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="work-log-duration">Duration (minutes)</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  id="work-log-duration"
                  type="number"
                  min={1}
                  max={1440}
                  step={1}
                  value={durationText}
                  onChange={(e) => setDurationText(e.target.value)}
                  placeholder="Optional"
                  className="w-24"
                />
                {WORK_LOG_DURATION_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    size="sm"
                    variant={durationText === String(preset.minutes) ? "default" : "outline"}
                    onClick={() => handlePresetClick(preset.minutes)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="work-log-occurred-at">Occurred at</Label>
              <Input
                id="work-log-occurred-at"
                type="datetime-local"
                max={maxDateTime}
                value={occurredAtLocal}
                onChange={(e) => setOccurredAtLocal(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="work-log-participants">Participants</Label>
            <Input
              id="work-log-participants"
              value={participantsText}
              onChange={(e) => setParticipantsText(e.target.value)}
              placeholder="alice, bob (comma-separated, optional)"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="work-log-notes">Notes</Label>
            <Textarea
              id="work-log-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional markdown notes or decisions..."
              rows={3}
              maxLength={20000}
            />
          </div>
        </form>

        <div className="space-y-4">
          {error ? (
            <p
              role="alert"
              className="text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="quick-log-form"
              disabled={isPending}
            >
              {isPending ? "Saving..." : editEntry ? "Save changes" : "Log work"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
