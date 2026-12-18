import { workLogService } from "@/features/work-log/services/work-log-service";
import {
  getWeekBounds,
  parseWeekStart,
  parseWorkLogSearchParams,
} from "@/features/work-log/utils/week";
import { WorkLogView } from "@/features/work-log/work-log";

export default async function WorkLogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const now = new Date();
  const currentWeekStart = parseWeekStart(undefined, now);
  const filters = parseWorkLogSearchParams(params, now);
  const bounds = getWeekBounds(filters.week);

  const data = await workLogService.fetchWeeklyData({
    from: bounds.fromIso,
    to: bounds.toIso,
    kind: filters.kind === "all" ? undefined : filters.kind,
    projectId: filters.projectId === "all" ? undefined : filters.projectId,
    participant: filters.participant === "all" ? undefined : filters.participant,
  });

  return (
    <WorkLogView
      bounds={bounds}
      currentWeekStart={currentWeekStart}
      filters={filters}
      data={data}
    />
  );
}
