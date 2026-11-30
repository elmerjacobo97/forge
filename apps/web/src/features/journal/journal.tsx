import { JournalDay } from "./components/journal-day";
import { JournalToolbar } from "./components/journal-toolbar";
import type { JournalProject, WeekLog } from "./types";
import { addDays } from "@forge/core";
import { mondayOf, weekRangeLabel } from "./utils/journal-week";

export function Journal({
  weekLog,
  today,
  projectId,
  projects,
}: {
  weekLog: WeekLog;
  today: string;
  projectId?: string;
  projects: JournalProject[];
}) {
  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <h1 className="font-heading text-lg font-medium tracking-tight">Journal</h1>
        <p className="text-xs text-muted-foreground">
          Your week at a glance: entries, meetings, and ticket activity.
        </p>
      </div>

      <JournalToolbar
        weekStart={weekLog.weekStart}
        previousWeek={addDays(weekLog.weekStart, -7)}
        nextWeek={addDays(weekLog.weekStart, 7)}
        currentWeek={mondayOf(today)}
        label={weekRangeLabel(weekLog.weekStart)}
        projectId={projectId}
        projects={projects}
      />

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto">
        {weekLog.days.map((day) => (
          <JournalDay
            key={day.date}
            day={day}
            isToday={day.date === today}
            projectId={projectId}
            projects={projects}
          />
        ))}
      </div>
    </div>
  );
}
