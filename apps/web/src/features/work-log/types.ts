export const WORK_LOG_KINDS = ["meeting", "review", "support", "milestone", "other"] as const;
export type WorkLogKind = (typeof WORK_LOG_KINDS)[number];

export const WORK_LOG_KIND_LABELS: Record<WorkLogKind, string> = {
  meeting: "Meeting",
  review: "Review",
  support: "Support",
  milestone: "Milestone",
  other: "Other",
};

export const WORK_LOG_DURATION_PRESETS = [
  { label: "15m", minutes: 15 },
  { label: "30m", minutes: 30 },
  { label: "1h", minutes: 60 },
] as const;

export const WORK_LOG_NO_PROJECT_VALUE = "__none__";

export interface WorkLog {
  id: string;
  projectId: string | null;
  summary: string;
  kind: WorkLogKind;
  durationMinutes: number | null;
  participants: string[];
  notes: string | null;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkLogProjectOption {
  id: string;
  name: string;
}

export interface WeeklyTicketActivity {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  column: string;
  totalElapsedMs: number;
  weekElapsedMs: number;
}

export interface WeeklyWorkLogData {
  workLogs: WorkLog[];
  allWeekWorkLogs: WorkLog[];
  tickets: WeeklyTicketActivity[];
  projects: WorkLogProjectOption[];
  participants: string[];
}
