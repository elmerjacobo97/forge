"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { LinkButton } from "@/components/link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createWorkLogAction } from "@/features/work-log/actions";
import { QuickLogDialog } from "@/features/work-log/components/quick-log-dialog";
import {
  WORK_LOG_DURATION_PRESETS,
  WORK_LOG_KINDS,
  WORK_LOG_KIND_LABELS,
  WORK_LOG_NO_PROJECT_VALUE,
} from "@/features/work-log/types";
import type { WorkLog, WorkLogKind, WorkLogProjectOption } from "@/features/work-log/types";
import { formatMinutesShort } from "@/features/work-log/utils/weekly-markdown";

interface TodayQuickLogProps {
  todayWorkLogs: WorkLog[];
  projects: WorkLogProjectOption[];
}

export function TodayQuickLog({ todayWorkLogs, projects }: TodayQuickLogProps) {
  const router = useRouter();
  const [summary, setSummary] = useState("");
  const [kind, setKind] = useState<WorkLogKind>("meeting");
  const [projectId, setProjectId] = useState<string>(WORK_LOG_NO_PROJECT_VALUE);
  const [durationMinutes, setDurationMinutes] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const submittingRef = useRef(false);

  const projectNames = new Map(projects.map((project) => [project.id, project.name]));

  function handlePresetClick(minutes: number) {
    setDurationMinutes((current) => (current === minutes ? null : minutes));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setError(null);

    const trimmed = summary.trim();
    const payload = {
      summary: trimmed,
      kind,
      projectId: projectId === WORK_LOG_NO_PROJECT_VALUE ? null : projectId,
      durationMinutes,
      participants: [],
      notes: null,
    };

    startTransition(async () => {
      try {
        const result = await createWorkLogAction(payload);
        if (!result.ok) {
          setError(result.message);
          toast.error(result.message);
          return;
        }

        setSummary("");
        setDurationMinutes(null);
        toast.success("Work log saved.");
        router.refresh();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to save work log.";
        setError(message);
        toast.error(message);
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <section
      aria-labelledby="today-quick-log-heading"
      className="space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="today-quick-log-heading"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Quick Log
        </h2>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">Today&apos;s Work Log</CardTitle>
            <Badge variant="secondary">{todayWorkLogs.length}</Badge>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDialogOpen(true)}
            >
              Details
            </Button>
            <LinkButton
              href="/work-log"
              size="sm"
              variant="ghost"
            >
              All logs
            </LinkButton>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <form
            onSubmit={handleSubmit}
            className="space-y-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Input
                aria-label="Quick log summary"
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                placeholder="Log a meeting, review, support, or milestone… (Enter to save)"
                maxLength={240}
                disabled={isPending}
                className="h-8 min-w-[220px] flex-1"
              />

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
                  size="sm"
                  aria-label="Work log kind"
                  className="w-32"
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

              <Select
                value={projectId}
                items={[
                  { value: WORK_LOG_NO_PROJECT_VALUE, label: "General" },
                  ...projects.map((project) => ({ value: project.id, label: project.name })),
                ]}
                onValueChange={(value) => {
                  if (value) setProjectId(value);
                }}
              >
                <SelectTrigger
                  size="sm"
                  aria-label="Work log project"
                  className="w-40"
                >
                  <SelectValue placeholder="General" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={WORK_LOG_NO_PROJECT_VALUE}>General</SelectItem>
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

              <div
                className="flex items-center gap-1"
                role="group"
                aria-label="Duration presets"
              >
                {WORK_LOG_DURATION_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    size="sm"
                    variant={durationMinutes === preset.minutes ? "default" : "outline"}
                    onClick={() => handlePresetClick(preset.minutes)}
                    disabled={isPending}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={isPending}
              >
                {isPending ? "Saving..." : "Log"}
              </Button>
            </div>

            {error ? (
              <p
                role="alert"
                className="text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}
          </form>

          {todayWorkLogs.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-4 text-xs text-muted-foreground">
              No work logs recorded today yet. Use the bar above to capture off-ticket activity.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {todayWorkLogs.map((log) => {
                const projectName = log.projectId ? projectNames.get(log.projectId) : null;
                return (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="text-xs"
                      >
                        {WORK_LOG_KIND_LABELS[log.kind]}
                      </Badge>
                      <span className="truncate text-sm">{log.summary}</span>
                      {projectName ? (
                        <Badge
                          variant="secondary"
                          className="max-w-full text-xs"
                        >
                          <span className="truncate">{projectName}</span>
                        </Badge>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                      {log.durationMinutes !== null ? (
                        <span>{formatMinutesShort(log.durationMinutes)}</span>
                      ) : null}
                      {log.participants.length > 0 ? (
                        <span>· {log.participants.join(", ")}</span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <QuickLogDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        projects={projects}
        onSaved={() => router.refresh()}
      />
    </section>
  );
}
