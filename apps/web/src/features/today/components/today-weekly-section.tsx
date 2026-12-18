"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { LinkButton } from "@/components/link-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { WorkLogProjectOption } from "@/features/work-log/types";
import {
  buildWeeklyMarkdown,
  formatMinutesShort,
  formatMsShort,
} from "@/features/work-log/utils/weekly-markdown";
import type { TodayWeeklySummary } from "../types";

interface TodayWeeklySectionProps {
  weekly: TodayWeeklySummary;
  projects: WorkLogProjectOption[];
}

export function TodayWeeklySection({ weekly, projects }: TodayWeeklySectionProps) {
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const markdown = useMemo(
    () =>
      buildWeeklyMarkdown({
        weekStart: weekly.weekStart,
        weekEnd: weekly.weekEnd,
        tickets: weekly.tickets,
        workLogs: weekly.workLogs,
        projects,
      }),
    [weekly.weekStart, weekly.weekEnd, weekly.tickets, weekly.workLogs, projects],
  );

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      toast.success("Weekly summary copied to clipboard.");
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = setTimeout(() => {
        setCopied(false);
        copiedTimerRef.current = null;
      }, 2000);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  const isEmpty = weekly.activeTicketCount === 0 && weekly.workLogCount === 0;
  const devTime = formatMsShort(weekly.devElapsedMs) ?? "0m";
  const workLogTime = formatMinutesShort(weekly.workLogMinutes);

  return (
    <section
      aria-labelledby="today-weekly-heading"
      className="space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="today-weekly-heading"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          This week
        </h2>
        <span className="text-xs text-muted-foreground">{weekly.weekLabel}</span>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 pb-3 sm:flex-row">
          <CardTitle className="text-base">Weekly Summary</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCopyMarkdown}
            >
              {copied ? "Copied" : "Copy Markdown"}
            </Button>
            <LinkButton
              href="/work-log?tab=summary"
              size="sm"
              variant="ghost"
            >
              Open Summary
            </LinkButton>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Tickets</p>
              <p className="mt-1 text-lg font-semibold">
                {weekly.completedTicketCount}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  done / {weekly.activeTicketCount} active
                </span>
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Work Logs</p>
              <p className="mt-1 text-lg font-semibold">{weekly.workLogCount}</p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Dev Time</p>
              <p className="mt-1 text-lg font-semibold">{devTime}</p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Work Log Time</p>
              <p className="mt-1 text-lg font-semibold">{workLogTime}</p>
            </div>
          </div>

          {isEmpty ? (
            <p className="text-xs text-muted-foreground">
              No tickets or work logs recorded for this week yet.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
