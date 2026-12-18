import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeTags } from "./schema-utils.js";
import { asRecord, asRows, stringField, throwIfError } from "./supabase-data.js";
import { WORK_LOG_KINDS } from "./types.js";
import type {
  WorkLog,
  WorkLogCreateInput,
  WorkLogKind,
  WorkLogListOptions,
  WorkLogUpdateInput,
} from "./types.js";

const TABLE = "work_logs";
export const WORK_LOG_COLUMNS =
  "id,project_id,summary,kind,duration_minutes,participants,notes,occurred_at,created_at,updated_at";

function asKind(value: unknown): WorkLogKind {
  if (typeof value !== "string" || !(WORK_LOG_KINDS as readonly string[]).includes(value)) {
    throw new Error(`Invalid work log row: kind must be one of ${WORK_LOG_KINDS.join(", ")}.`);
  }
  return value as WorkLogKind;
}

function asNullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new Error(`Invalid work log row: ${field} must be a string or null.`);
  }
  return value;
}

function asNullableNumber(value: unknown, field: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Invalid work log row: ${field} must be a number or null.`);
  }
  return value;
}

function asParticipants(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error("Invalid work log row: participants must be a string array.");
  }
  return value;
}

export function mapRowToWorkLog(value: unknown): WorkLog {
  const row = asRecord(value, "work log row");

  return {
    id: stringField(row, "id", "work log row"),
    projectId: asNullableString(row.project_id, "project_id"),
    summary: stringField(row, "summary", "work log row"),
    kind: asKind(row.kind),
    durationMinutes: asNullableNumber(row.duration_minutes, "duration_minutes"),
    participants: asParticipants(row.participants),
    notes: asNullableString(row.notes, "notes"),
    occurredAt: stringField(row, "occurred_at", "work log row"),
    createdAt: stringField(row, "created_at", "work log row"),
    updatedAt: stringField(row, "updated_at", "work log row"),
  };
}

function quote(value: string): string {
  return `"${value.replace(/([\\"])/g, "\\$1")}"`;
}

function buildSearchFilter(q: string): string {
  const pattern = `%${q.replace(/([\\%_])/g, "\\$1")}%`;
  return [`summary.ilike.${quote(pattern)}`, `notes.ilike.${quote(pattern)}`].join(",");
}

export type WorkLogsServiceDeps = { client: SupabaseClient };

export function createWorkLogsService({ client }: WorkLogsServiceDeps) {
  async function get(id: string): Promise<WorkLog> {
    const response = await client
      .from(TABLE)
      .select(WORK_LOG_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    throwIfError(response.error, "Failed to get work log.");
    const data: unknown = response.data;
    if (data === null) throw new Error("Work log not found.");
    return mapRowToWorkLog(data);
  }

  return {
    async list(options: WorkLogListOptions = {}): Promise<WorkLog[]> {
      let query = client.from(TABLE).select(WORK_LOG_COLUMNS);
      if (options.from !== undefined) query = query.gte("occurred_at", options.from);
      if (options.to !== undefined) query = query.lte("occurred_at", options.to);
      if (options.kind !== undefined) query = query.eq("kind", options.kind);
      if (options.projectId !== undefined) query = query.eq("project_id", options.projectId);
      if (options.participant !== undefined) {
        query = query.contains("participants", [options.participant.trim().toLowerCase()]);
      }
      if (options.q !== undefined && options.q.length > 0) {
        query = query.or(buildSearchFilter(options.q));
      }
      query = query.order("occurred_at", { ascending: false });
      if (options.limit !== undefined) {
        const offset = options.offset ?? 0;
        query = query.range(offset, offset + options.limit - 1);
      }
      const response = await query;
      throwIfError(response.error, "Failed to list work logs.");
      const data: unknown = response.data;
      return asRows(data, "work log list").map(mapRowToWorkLog);
    },

    get,

    async create(input: WorkLogCreateInput): Promise<WorkLog> {
      const row: Record<string, unknown> = {
        summary: input.summary,
        kind: input.kind ?? "other",
        project_id: input.projectId ?? null,
        duration_minutes: input.durationMinutes ?? null,
        participants: normalizeTags(input.participants ?? []),
        notes: input.notes ?? null,
      };
      if (input.occurredAt !== undefined) {
        row.occurred_at = input.occurredAt;
      }

      const response = await client.from(TABLE).insert([row]).select(WORK_LOG_COLUMNS).single();
      throwIfError(response.error, "Failed to create work log.");
      const data: unknown = response.data;
      return mapRowToWorkLog(data);
    },

    async update(id: string, input: WorkLogUpdateInput): Promise<WorkLog> {
      if (
        input.participants !== undefined &&
        (input.addParticipants !== undefined || input.removeParticipants !== undefined)
      ) {
        throw new Error(
          "Cannot combine participants with addParticipants or removeParticipants.",
        );
      }

      const changes: Record<string, unknown> = {};
      if (input.summary !== undefined) changes.summary = input.summary;
      if (input.kind !== undefined) changes.kind = input.kind;
      if (input.projectId !== undefined) changes.project_id = input.projectId;
      if (input.durationMinutes !== undefined) changes.duration_minutes = input.durationMinutes;
      if (input.notes !== undefined) changes.notes = input.notes;
      if (input.occurredAt !== undefined) changes.occurred_at = input.occurredAt;
      if (input.participants !== undefined) {
        changes.participants = normalizeTags(input.participants);
      }

      const hasDeltaParticipants =
        input.addParticipants !== undefined || input.removeParticipants !== undefined;

      if (Object.keys(changes).length === 0 && !hasDeltaParticipants) {
        throw new Error("Nothing to update. Provide at least one field.");
      }

      const existing = await get(id);
      if (hasDeltaParticipants) {
        const removeSet = new Set(normalizeTags(input.removeParticipants ?? []));
        const merged = [
          ...existing.participants.filter((item) => !removeSet.has(item.toLowerCase())),
          ...(input.addParticipants ?? []),
        ];
        changes.participants = normalizeTags(merged);
      }

      const response = await client
        .from(TABLE)
        .update(changes)
        .eq("id", id)
        .select(WORK_LOG_COLUMNS)
        .single();
      throwIfError(response.error, "Failed to update work log.");
      const data: unknown = response.data;
      return mapRowToWorkLog(data);
    },

    async delete(id: string): Promise<void> {
      await get(id);
      const response = await client.from(TABLE).delete().eq("id", id);
      throwIfError(response.error, "Failed to delete work log.");
    },
  };
}

export type WorkLogsService = ReturnType<typeof createWorkLogsService>;
