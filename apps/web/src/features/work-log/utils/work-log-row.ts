import { z } from "zod";

import { WORK_LOG_KINDS, type WorkLog } from "../types";

export const WORK_LOG_SELECT =
  "id,project_id,summary,kind,duration_minutes,participants,notes,occurred_at,created_at,updated_at";

export const workLogRowSchema = z.object({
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

export function toWorkLog(value: unknown): WorkLog {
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
