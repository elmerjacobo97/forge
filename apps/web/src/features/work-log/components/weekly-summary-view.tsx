"use client";

import { useMemo } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WORK_LOG_KINDS, WORK_LOG_KIND_LABELS } from "../types";
import type {
  WeeklyTicketActivity,
  WorkLog,
  WorkLogKind,
  WorkLogProjectOption,
} from "../types";
import {
  buildWeeklyMarkdown,
  formatMinutesShort,
  formatMsShort,
} from "../utils/weekly-markdown";

interface WeeklySummaryViewProps {
  weekStart: string;
  weekEnd: string;
  tickets: WeeklyTicketActivity[];
  workLogs: WorkLog[];
  projects: WorkLogProjectOption[];
}

export function WeeklySummaryView({
  weekStart,
  weekEnd,
  tickets,
  workLogs,
  projects,
}: WeeklySummaryViewProps) {
  const markdown = useMemo(
    () => buildWeeklyMarkdown({ weekStart, weekEnd, tickets, workLogs, projects }),
    [weekStart, weekEnd, tickets, workLogs, projects],
  );

  const totalWorkLogMinutes = workLogs.reduce((sum, log) => sum + (log.durationMinutes ?? 0), 0);
  const totalTicketMs = tickets.reduce(
    (sum, ticket) => sum + (ticket.weekElapsedMs > 0 ? ticket.weekElapsedMs : ticket.totalElapsedMs),
    0,
  );

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(markdown);
      toast.success("Weekly summary copied to clipboard.");
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  if (tickets.length === 0 && workLogs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 py-12 text-center">
        <p className="text-sm font-medium">No activity recorded for this week</p>
        <p className="text-xs text-muted-foreground">
          Tickets with activity and off-ticket work logs for {weekStart} – {weekEnd} will appear
          here.
        </p>
      </div>
    );
  }

  const projectNames = new Map(projects.map((p) => [p.id, p.name]));
  const projectIds = new Set<string>();
  for (const ticket of tickets) {
    projectIds.add(ticket.projectId);
    if (!projectNames.has(ticket.projectId)) projectNames.set(ticket.projectId, ticket.projectName);
  }
  for (const log of workLogs) {
    if (log.projectId) projectIds.add(log.projectId);
  }
  const sortedProjectIds = Array.from(projectIds).sort((a, b) =>
    (projectNames.get(a) ?? a).localeCompare(projectNames.get(b) ?? b),
  );
  const generalLogs = workLogs.filter((log) => log.projectId === null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <span>
            <strong>{tickets.length}</strong> {tickets.length === 1 ? "ticket" : "tickets"}
            {totalTicketMs > 0 ? ` (${formatMsShort(totalTicketMs)})` : ""}
          </span>
          <span>
            <strong>{workLogs.length}</strong> {workLogs.length === 1 ? "work log" : "work logs"}
            {totalWorkLogMinutes > 0 ? ` (${formatMinutesShort(totalWorkLogMinutes)})` : ""}
          </span>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleCopyMarkdown}
        >
          Copy Markdown
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {sortedProjectIds.map((projectId) => {
          const projectName = projectNames.get(projectId) ?? "Unknown project";
          const projectTickets = tickets.filter((t) => t.projectId === projectId);
          const projectLogs = workLogs.filter((l) => l.projectId === projectId);

          return (
            <Card key={projectId}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{projectName}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {projectTickets.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Tickets
                    </h3>
                    <ul className="space-y-1.5 text-sm">
                      {projectTickets.map((ticket) => {
                        const elapsed =
                          ticket.weekElapsedMs > 0
                            ? formatMsShort(ticket.weekElapsedMs)
                            : formatMsShort(ticket.totalElapsedMs);
                        return (
                          <li
                            key={ticket.id}
                            className="flex flex-wrap items-center gap-2"
                          >
                            <Badge variant="outline">{ticket.column}</Badge>
                            <span>{ticket.title}</span>
                            {elapsed ? (
                              <span className="text-xs text-muted-foreground">({elapsed})</span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}

                {WORK_LOG_KINDS.map((kind) => {
                  const ofKind = projectLogs.filter((log) => log.kind === kind);
                  if (ofKind.length === 0) return null;
                  return (
                    <div
                      key={kind}
                      className="space-y-2"
                    >
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {WORK_LOG_KIND_LABELS[kind as WorkLogKind]}
                      </h3>
                      <ul className="space-y-1.5 text-sm">
                        {ofKind.map((log) => (
                          <li
                            key={log.id}
                            className="flex flex-wrap items-center gap-2"
                          >
                            <span>{log.summary}</span>
                            {log.durationMinutes !== null ? (
                              <span className="text-xs text-muted-foreground">
                                ({formatMinutesShort(log.durationMinutes)})
                              </span>
                            ) : null}
                            {log.participants.length > 0 ? (
                              <span className="text-xs text-muted-foreground">
                                — {log.participants.join(", ")}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}

        {generalLogs.length > 0 ? (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">General</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {WORK_LOG_KINDS.map((kind) => {
                const ofKind = generalLogs.filter((log) => log.kind === kind);
                if (ofKind.length === 0) return null;
                return (
                  <div
                    key={kind}
                    className="space-y-2"
                  >
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {WORK_LOG_KIND_LABELS[kind as WorkLogKind]}
                    </h3>
                    <ul className="space-y-1.5 text-sm">
                      {ofKind.map((log) => (
                        <li
                          key={log.id}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <span>{log.summary}</span>
                          {log.durationMinutes !== null ? (
                            <span className="text-xs text-muted-foreground">
                              ({formatMinutesShort(log.durationMinutes)})
                            </span>
                          ) : null}
                          {log.participants.length > 0 ? (
                            <span className="text-xs text-muted-foreground">
                              — {log.participants.join(", ")}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
