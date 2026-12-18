import { TodayFocusSection } from "./components/today-focus-section";
import { TodayQuickLog } from "./components/today-quick-log";
import { TodayWeeklySection } from "./components/today-weekly-section";
import type { TodayData } from "./types";

function formatTodayHeaderDate(todayDate: string): string {
  const [year, month, day] = todayDate.split("-").map(Number);
  if (!year || !month || !day) return todayDate;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

interface TodayViewProps {
  data: TodayData;
}

export function TodayView({ data }: TodayViewProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Today</h1>
        <p className="text-sm text-muted-foreground">{formatTodayHeaderDate(data.todayDate)}</p>
      </div>

      <TodayFocusSection
        inProgressTickets={data.inProgressTickets}
        reviewInbox={data.reviewInbox}
      />

      <TodayQuickLog
        todayWorkLogs={data.todayWorkLogs}
        projects={data.projects}
      />

      <TodayWeeklySection
        weekly={data.weekly}
        projects={data.projects}
      />
    </div>
  );
}
