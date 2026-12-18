import "server-only";

import { listInProgressTickets } from "@/features/dev-board/services/in-progress-tickets-service";
import { listReviewInbox } from "@/features/dev-board/services/review-inbox-service";
import { workLogService } from "@/features/work-log/services/work-log-service";
import { formatUtcDate, getWeekBounds, parseWeekStart } from "@/features/work-log/utils/week";
import { sumWeeklyTicketElapsedMs } from "@/features/work-log/utils/weekly-markdown";
import type { TodayData } from "../types";

export const todayService = {
  async fetchTodayData(now = new Date()): Promise<TodayData> {
    const todayDate = formatUtcDate(now);
    const weekStart = parseWeekStart(undefined, now);
    const bounds = getWeekBounds(weekStart);

    const [inProgressTickets, reviewInbox, weeklyData] = await Promise.all([
      listInProgressTickets(now),
      listReviewInbox(),
      workLogService.fetchWeeklyData({ from: bounds.fromIso, to: bounds.toIso }),
    ]);

    const todayWorkLogs = weeklyData.allWeekWorkLogs.filter(
      (log) => log.occurredAt.slice(0, 10) === todayDate,
    );

    const completedTicketCount = weeklyData.tickets.filter(
      (ticket) => ticket.column === "done",
    ).length;

    const devElapsedMs = sumWeeklyTicketElapsedMs(weeklyData.tickets);

    const workLogMinutes = weeklyData.allWeekWorkLogs.reduce(
      (sum, log) => sum + (log.durationMinutes ?? 0),
      0,
    );

    return {
      todayDate,
      inProgressTickets,
      reviewInbox,
      todayWorkLogs,
      projects: weeklyData.projects,
      weekly: {
        weekStart,
        weekEnd: bounds.weekEnd,
        weekLabel: bounds.label,
        activeTicketCount: weeklyData.tickets.length,
        completedTicketCount,
        workLogCount: weeklyData.allWeekWorkLogs.length,
        devElapsedMs,
        workLogMinutes,
        tickets: weeklyData.tickets,
        workLogs: weeklyData.allWeekWorkLogs,
      },
    };
  },
};
