import { z } from "zod";
import { WORK_LOG_KINDS } from "../types";

const FUTURE_TOLERANCE_MS = 60_000;

export function normalizeParticipants(values: string[]): string[] {
  const normalized = values
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
  return Array.from(new Set(normalized));
}

export function parseParticipantsInput(raw: string): string[] {
  if (!raw.trim()) return [];
  return normalizeParticipants(raw.split(","));
}

const summarySchema = z
  .string({ error: "Summary is required." })
  .trim()
  .min(2, "Summary must be at least 2 characters.")
  .max(240, "Summary must be at most 240 characters.");

export const workLogKindSchema = z.enum(WORK_LOG_KINDS, {
  error: `Kind must be one of ${WORK_LOG_KINDS.join(", ")}.`,
});

const projectIdSchema = z.uuid("Project id must be a valid UUID.").nullable();

const durationMinutesSchema = z
  .number({ error: "Duration must be a number of minutes." })
  .int("Duration must be a whole number of minutes.")
  .min(1, "Duration must be between 1 and 1440 minutes.")
  .max(1440, "Duration must be between 1 and 1440 minutes.")
  .nullable();

const participantsSchema = z.array(z.string());

const notesSchema = z
  .string()
  .max(20000, "Notes must be at most 20000 characters.")
  .nullable();

const occurredAtSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Occurred time must be a valid ISO 8601 timestamp.",
  })
  .refine((value) => Date.parse(value) <= Date.now() + FUTURE_TOLERANCE_MS, {
    message: "Occurred time cannot be in the future.",
  });

export const workLogCreateSchema = z.object({
  summary: summarySchema,
  kind: workLogKindSchema.default("other"),
  projectId: projectIdSchema.optional().default(null),
  durationMinutes: durationMinutesSchema.optional().default(null),
  participants: participantsSchema.default([]).transform(normalizeParticipants),
  notes: notesSchema.optional().default(null),
  occurredAt: occurredAtSchema.optional(),
});

export const workLogUpdateSchema = z
  .object({
    summary: summarySchema.optional(),
    kind: workLogKindSchema.optional(),
    projectId: projectIdSchema.optional(),
    durationMinutes: durationMinutesSchema.optional(),
    participants: participantsSchema.transform(normalizeParticipants).optional(),
    addParticipants: participantsSchema.transform(normalizeParticipants).optional(),
    removeParticipants: participantsSchema.transform(normalizeParticipants).optional(),
    notes: notesSchema.optional(),
    occurredAt: occurredAtSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update.",
  })
  .refine(
    (value) =>
      !(
        value.participants !== undefined &&
        (value.addParticipants !== undefined || value.removeParticipants !== undefined)
      ),
    {
      message: "Cannot combine participants with addParticipants or removeParticipants.",
    },
  );

export type WorkLogCreatePayload = z.infer<typeof workLogCreateSchema>;
export type WorkLogUpdatePayload = z.infer<typeof workLogUpdateSchema>;
