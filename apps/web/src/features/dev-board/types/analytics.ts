import type { WorkLogKind } from "@/features/work-log/types";
import type { ColumnId, Priority, Ticket } from "./board";

export type AnalyticsPreset = "7d" | "30d" | "90d" | "custom";

export interface AnalyticsRange {
  from: string;
  to: string;
}

export interface TicketEvent {
  id: string;
  ticketId: string;
  eventType: "created" | "moved" | "started" | "completed" | "paused" | "resumed";
  fromColumn: ColumnId | null;
  toColumn: ColumnId | null;
  occurredAt: string;
}

export interface TimeEntry {
  id: string;
  ticketId: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
}

export interface WorkLogEntry {
  id: string;
  kind: WorkLogKind;
  durationMinutes: number;
  occurredAt: string;
  summary: string;
}

export interface AnalyticsData {
  tickets: Ticket[];
  events: TicketEvent[];
  timeEntries: TimeEntry[];
  workLogs: WorkLogEntry[];
}

export interface AnalyticsSummary {
  completed: number;
  loggedMs: number;
  workLogMs: number;
  averageCycleMs: number | null;
  active: number;
  paused: number;
  longestTicket: { title: string; durationMs: number } | null;
  throughput: { date: string; completed: number }[];
  loggedTime: { date: string; durationMs: number; workLogMs: number }[];
  workLogByKind: { kind: WorkLogKind; durationMs: number; count: number }[];
  status: { column: ColumnId; count: number }[];
  priority: { priority: Priority; durationMs: number }[];
  topTickets: { ticket: Ticket; durationMs: number }[];
}
