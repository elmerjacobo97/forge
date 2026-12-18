"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QuickLogDialog } from "./components/quick-log-dialog";
import { WeeklySummaryView } from "./components/weekly-summary-view";
import { WorkLogEntries } from "./components/work-log-entries";
import type { WeeklyWorkLogData, WorkLog } from "./types";
import { shiftWeek } from "./utils/week";
import type { WeekBounds, WorkLogSearchFilters } from "./utils/week";

interface WorkLogViewProps {
  bounds: WeekBounds;
  currentWeekStart: string;
  filters: WorkLogSearchFilters;
  data: WeeklyWorkLogData;
}

export function WorkLogView({ bounds, currentWeekStart, filters, data }: WorkLogViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<WorkLog | null>(null);

  function updateQuery(patch: Partial<WorkLogSearchFilters>) {
    const next: WorkLogSearchFilters = { ...filters, ...patch };
    const params = new URLSearchParams();
    if (next.week !== currentWeekStart) params.set("week", next.week);
    if (next.tab !== "entries") params.set("tab", next.tab);
    if (next.kind !== "all") params.set("kind", next.kind);
    if (next.projectId !== "all") params.set("projectId", next.projectId);
    if (next.participant !== "all") params.set("participant", next.participant);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  function handleOpenCreate() {
    setEditEntry(null);
    setDialogOpen(true);
  }

  function handleOpenEdit(entry: WorkLog) {
    setEditEntry(entry);
    setDialogOpen(true);
  }

  const isCurrentWeek = bounds.weekStart === currentWeekStart;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Work Log</h1>
          <p className="text-sm text-muted-foreground">
            Track off-ticket work and prepare your weekly summary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Previous week"
              onClick={() => updateQuery({ week: shiftWeek(bounds.weekStart, -1) })}
            >
              Prev
            </Button>
            <span className="px-2 text-xs font-medium">{bounds.label}</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Next week"
              onClick={() => updateQuery({ week: shiftWeek(bounds.weekStart, 1) })}
            >
              Next
            </Button>
          </div>

          {!isCurrentWeek ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => updateQuery({ week: currentWeekStart })}
            >
              This week
            </Button>
          ) : null}

          <Button
            type="button"
            size="sm"
            onClick={handleOpenCreate}
            className="gap-1.5"
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
              className="size-3.5"
            />
            Log work
          </Button>
        </div>
      </div>

      <Tabs
        value={filters.tab}
        onValueChange={(value) => {
          if (value === "entries" || value === "summary") {
            updateQuery({ tab: value });
          }
        }}
      >
        <TabsList>
          <TabsTrigger value="entries">Entries ({data.workLogs.length})</TabsTrigger>
          <TabsTrigger value="summary">Weekly Summary</TabsTrigger>
        </TabsList>

        <TabsContent
          value="entries"
          className="mt-4"
        >
          <WorkLogEntries
            entries={data.workLogs}
            projects={data.projects}
            participants={data.participants}
            filters={filters}
            onFilterChange={updateQuery}
            onEdit={handleOpenEdit}
            onAddNew={handleOpenCreate}
            onMutated={() => router.refresh()}
          />
        </TabsContent>

        <TabsContent
          value="summary"
          className="mt-4"
        >
          <WeeklySummaryView
            weekStart={bounds.weekStart}
            weekEnd={bounds.weekEnd}
            tickets={data.tickets}
            workLogs={data.allWeekWorkLogs}
            projects={data.projects}
          />
        </TabsContent>
      </Tabs>

      <QuickLogDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditEntry(null);
        }}
        projects={data.projects}
        editEntry={editEntry}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
