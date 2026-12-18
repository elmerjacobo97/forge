import "server-only";

import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { WorkLogCreatePayload, WorkLogUpdatePayload } from "../schemas/work-log";
import { normalizeParticipants } from "../schemas/work-log";
import { WORK_LOG_KINDS } from "../types";
import type {
  WeeklyTicketActivity,
  WeeklyWorkLogData,
  WorkLog,
  WorkLogKind,
  WorkLogProjectOption,
} from "../types";

const WORK_LOG_SELECT =
  "id,project_id,summary,kind,duration_minutes,participants,notes,occurred_at,created_at,updated_at";

const workLogRowSchema = z.object({
  id: z.string(),
  project_id: z.string().nullable(),
  summary: z.string(),
  kind: z.enum(WORK_LOG_KINDS),
  duration_minutes: z.number().nullable(),
  participants: z.array(z.string()),
  notes: z.string().nullable(),
  occurred_at: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

const projectOptionRowSchema = z.object({
  id: z.string(),
  name: z.string(),
});

const eventTicketRowSchema = z.object({
  ticket_id: z.string(),
});

const timeEntryRowSchema = z.object({
  ticket_id: z.string(),
  duration_ms: z.number(),
});

const ticketRowSchema = z.object({
  id: z.string(),
  project_id: z.string(),
  title: z.string(),
  column_id: z.string(),
  total_elapsed_ms: z.number(),
});

function toWorkLog(value: unknown): WorkLog {
  const row = workLogRowSchema.parse(value);
  return {
    id: row.id,
    projectId: row.project_id,
    summary: row.summary,
    kind: row.kind,
    durationMinutes: row.duration_minutes,
    participants: row.participants,
    notes: row.notes,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function failure(error: { message?: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback);
}

export interface WorkLogWeekQuery {
  from: string;
  to: string;
  kind?: WorkLogKind;
  projectId?: string;
  participant?: string;
}

export const workLogService = {
  async listProjectOptions(): Promise<WorkLogProjectOption[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("dev_board_projects")
      .select("id,name")
      .order("name", { ascending: true });
    if (error) throw failure(error, "Failed to load projects.");
    return projectOptionRowSchema.array().parse(data ?? []);
  },

  async fetchWeeklyData(query: WorkLogWeekQuery): Promise<WeeklyWorkLogData> {
    const supabase = await createSupabaseServerClient();

    const [logsResult, projectsResult, eventsResult, commentsResult, timeEntriesResult] =
      await Promise.all([
        supabase
          .from("work_logs")
          .select(WORK_LOG_SELECT)
          .gte("occurred_at", query.from)
          .lte("occurred_at", query.to)
          .order("occurred_at", { ascending: false }),
        supabase.from("dev_board_projects").select("id,name").order("name", { ascending: true }),
        supabase
          .from("dev_board_events")
          .select("ticket_id")
          .gte("occurred_at", query.from)
          .lte("occurred_at", query.to),
        supabase
          .from("dev_board_ticket_comments")
          .select("ticket_id")
          .gte("created_at", query.from)
          .lte("created_at", query.to),
        supabase
          .from("dev_board_time_entries")
          .select("ticket_id,duration_ms")
          .gte("ended_at", query.from)
          .lte("ended_at", query.to),
      ]);

    if (logsResult.error) throw failure(logsResult.error, "Failed to load work logs.");
    if (projectsResult.error) throw failure(projectsResult.error, "Failed to load projects.");
    if (eventsResult.error) throw failure(eventsResult.error, "Failed to load ticket events.");
    if (commentsResult.error) throw failure(commentsResult.error, "Failed to load ticket comments.");
    if (timeEntriesResult.error) {
      throw failure(timeEntriesResult.error, "Failed to load ticket time entries.");
    }

    const allWeekWorkLogs = workLogRowSchema.array().parse(logsResult.data ?? []).map(toWorkLog);
    const projects = projectOptionRowSchema.array().parse(projectsResult.data ?? []);
    const projectsById = new Map(projects.map((p) => [p.id, p.name]));

    const participants = Array.from(
      new Set(allWeekWorkLogs.flatMap((log) => log.participants)),
    ).sort((a, b) => a.localeCompare(b));

    const workLogs = allWeekWorkLogs.filter((log) => {
      if (query.kind && log.kind !== query.kind) return false;
      if (query.projectId === "none" && log.projectId !== null) return false;
      if (query.projectId && query.projectId !== "none" && log.projectId !== query.projectId) {
        return false;
      }
      if (query.participant && !log.participants.includes(query.participant.toLowerCase())) {
        return false;
      }
      return true;
    });

    const eventTicketIds = eventTicketRowSchema.array().parse(eventsResult.data ?? []);
    const commentTicketIds = eventTicketRowSchema.array().parse(commentsResult.data ?? []);
    const timeEntries = timeEntryRowSchema.array().parse(timeEntriesResult.data ?? []);

    const weekElapsedByTicket = new Map<string, number>();
    for (const entry of timeEntries) {
      weekElapsedByTicket.set(
        entry.ticket_id,
        (weekElapsedByTicket.get(entry.ticket_id) ?? 0) + entry.duration_ms,
      );
    }

    const activeTicketIds = Array.from(
      new Set([
        ...eventTicketIds.map((row) => row.ticket_id),
        ...commentTicketIds.map((row) => row.ticket_id),
        ...timeEntries.map((row) => row.ticket_id),
      ]),
    );

    let tickets: WeeklyTicketActivity[] = [];
    if (activeTicketIds.length > 0) {
      const ticketsResult = await supabase
        .from("dev_board_tickets")
        .select("id,project_id,title,column_id,total_elapsed_ms")
        .in("id", activeTicketIds);
      if (ticketsResult.error) {
        throw failure(ticketsResult.error, "Failed to load weekly tickets.");
      }
      const rows = ticketRowSchema.array().parse(ticketsResult.data ?? []);
      tickets = rows
        .filter((row) => row.column_id !== "backlog")
        .map((row) => ({
          id: row.id,
          projectId: row.project_id,
          projectName: projectsById.get(row.project_id) ?? "Unknown project",
          title: row.title,
          column: row.column_id,
          totalElapsedMs: row.total_elapsed_ms,
          weekElapsedMs: weekElapsedByTicket.get(row.id) ?? 0,
        }));
    }

    return {
      workLogs,
      allWeekWorkLogs,
      tickets,
      projects,
      participants,
    };
  },

  async createWorkLog(input: WorkLogCreatePayload): Promise<WorkLog> {
    const supabase = await createSupabaseServerClient();
    const row: Record<string, unknown> = {
      summary: input.summary,
      kind: input.kind,
      project_id: input.projectId ?? null,
      duration_minutes: input.durationMinutes ?? null,
      participants: input.participants,
      notes: input.notes ?? null,
    };
    if (input.occurredAt !== undefined) {
      row.occurred_at = input.occurredAt;
    }

    const { data, error } = await supabase
      .from("work_logs")
      .insert([row])
      .select(WORK_LOG_SELECT)
      .single();
    if (error) throw failure(error, "Failed to create work log.");
    return toWorkLog(data);
  },

  async updateWorkLog(workLogId: string, input: WorkLogUpdatePayload): Promise<WorkLog> {
    const supabase = await createSupabaseServerClient();
    const changes: Record<string, unknown> = {};
    if (input.summary !== undefined) changes.summary = input.summary;
    if (input.kind !== undefined) changes.kind = input.kind;
    if (input.projectId !== undefined) changes.project_id = input.projectId;
    if (input.durationMinutes !== undefined) changes.duration_minutes = input.durationMinutes;
    if (input.notes !== undefined) changes.notes = input.notes;
    if (input.occurredAt !== undefined) changes.occurred_at = input.occurredAt;
    if (input.participants !== undefined) changes.participants = input.participants;

    if (input.addParticipants !== undefined || input.removeParticipants !== undefined) {
      const existingResult = await supabase
        .from("work_logs")
        .select(WORK_LOG_SELECT)
        .eq("id", workLogId)
        .maybeSingle();
      if (existingResult.error) throw failure(existingResult.error, "Failed to load work log.");
      if (!existingResult.data) throw new Error("Work log not found.");
      const existing = toWorkLog(existingResult.data);
      const removeSet = new Set(input.removeParticipants ?? []);
      changes.participants = normalizeParticipants([
        ...existing.participants.filter((p) => !removeSet.has(p.toLowerCase())),
        ...(input.addParticipants ?? []),
      ]);
    }

    const { data, error } = await supabase
      .from("work_logs")
      .update(changes)
      .eq("id", workLogId)
      .select(WORK_LOG_SELECT)
      .single();
    if (error) throw failure(error, "Failed to update work log.");
    return toWorkLog(data);
  },

  async deleteWorkLog(workLogId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("work_logs").delete().eq("id", workLogId);
    if (error) throw failure(error, "Failed to delete work log.");
  },
};
