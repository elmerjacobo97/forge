"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupText } from "@/components/ui/button-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QuickLogDialog } from "./components/quick-log-dialog";
import { WeeklySummaryView } from "./components/weekly-summary-view";
import { WorkLogEntries } from "./components/work-log-entries";
import { useWorkLogRealtime } from "./hooks/use-work-log-realtime";
import type { WeeklyWorkLogData, WorkLog } from "./types";
import { shiftWeek } from "./utils/week";
import type { WeekBounds, WorkLogSearchFilters } from "./utils/week";
import type { WorkLogChange } from "./utils/work-log-realtime";
import {
  applyRealtimeWorkLog,
  collectParticipants,
  filterWorkLogs,
  isWorkLogInBounds,
} from "./utils/work-log-state";

interface WorkLogViewProps {
  userId?: string;
  bounds: WeekBounds;
  currentWeekStart: string;
  filters: WorkLogSearchFilters;
  data: WeeklyWorkLogData;
}

export function WorkLogView({ userId, bounds, currentWeekStart, filters, data }: WorkLogViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<WorkLog | null>(null);
  const [allWeekWorkLogs, setAllWeekWorkLogs] = useState<WorkLog[]>(data.allWeekWorkLogs);
  const [prevServerWorkLogs, setPrevServerWorkLogs] = useState(data.allWeekWorkLogs);

  if (data.allWeekWorkLogs !== prevServerWorkLogs) {
    setPrevServerWorkLogs(data.allWeekWorkLogs);
    setAllWeekWorkLogs(data.allWeekWorkLogs);
  }

  const { fromIso, toIso } = bounds;
  const knownProjectIds = useMemo(
    () => new Set(data.projects.map((project) => project.id)),
    [data.projects],
  );

  const handleRealtimeWorkLog = useCallback(
    (change: WorkLogChange) => {
      const weekRange = { fromIso, toIso };
      setAllWeekWorkLogs((current) => applyRealtimeWorkLog(current, change, weekRange));
      if (
        change.action !== "delete" &&
        change.workLog.projectId !== null &&
        isWorkLogInBounds(change.workLog, weekRange) &&
        !knownProjectIds.has(change.workLog.projectId)
      ) {
        router.refresh();
      }
    },
    [fromIso, toIso, knownProjectIds, router],
  );

  useWorkLogRealtime(userId, handleRealtimeWorkLog);

  const participants = useMemo(() => collectParticipants(allWeekWorkLogs), [allWeekWorkLogs]);
  const visibleWorkLogs = useMemo(
    () =>
      filterWorkLogs(allWeekWorkLogs, {
        kind: filters.kind,
        projectId: filters.projectId,
        participant: filters.participant,
      }),
    [allWeekWorkLogs, filters.kind, filters.projectId, filters.participant],
  );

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
          <h1 className="font-pixel text-xl tracking-tight">Work Log</h1>
          <p className="text-xs text-muted-foreground">
            Track off-ticket work and prepare your weekly summary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ButtonGroup aria-label="Week">
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label="Previous week"
              onClick={() => updateQuery({ week: shiftWeek(bounds.weekStart, -1) })}
            >
              Prev
            </Button>
            <ButtonGroupText className="bg-transparent text-xs">{bounds.label}</ButtonGroupText>
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label="Next week"
              onClick={() => updateQuery({ week: shiftWeek(bounds.weekStart, 1) })}
            >
              Next
            </Button>
          </ButtonGroup>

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
          <TabsTrigger value="entries">Entries ({visibleWorkLogs.length})</TabsTrigger>
          <TabsTrigger value="summary">Weekly Summary</TabsTrigger>
        </TabsList>

        <TabsContent
          value="entries"
          className="mt-4"
        >
          <WorkLogEntries
            entries={visibleWorkLogs}
            projects={data.projects}
            participants={participants}
            filters={filters}
            onFilterChange={updateQuery}
            onEdit={handleOpenEdit}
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
            workLogs={allWeekWorkLogs}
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
