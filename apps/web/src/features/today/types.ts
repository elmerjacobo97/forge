import type { InProgressTicketItem } from "@/features/dev-board/services/in-progress-tickets-service";
import type { ReviewInboxItem } from "@/features/dev-board/types/review-inbox";
import type {
  WeeklyTicketActivity,
  WorkLog,
  WorkLogProjectOption,
} from "@/features/work-log/types";

export type TodayFocusTicket = InProgressTicketItem;

export interface TodayWeeklySummary {
  weekStart: string;
  weekEnd: string;
  weekLabel: string;
  activeTicketCount: number;
  completedTicketCount: number;
  workLogCount: number;
  devElapsedMs: number;
  workLogMinutes: number;
  tickets: WeeklyTicketActivity[];
  workLogs: WorkLog[];
}

export interface TodayData {
  todayDate: string;
  inProgressTickets: TodayFocusTicket[];
  reviewInbox: ReviewInboxItem[];
  todayWorkLogs: WorkLog[];
  projects: WorkLogProjectOption[];
  weekly: TodayWeeklySummary;
}
