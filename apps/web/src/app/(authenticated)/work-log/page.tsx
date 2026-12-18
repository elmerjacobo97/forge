import { redirect } from "next/navigation";

import { getCurrentUser } from "@/features/auth/server";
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
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/login");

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
      userId={user.id}
      bounds={bounds}
      currentWeekStart={currentWeekStart}
      filters={filters}
      data={data}
    />
  );
}
