import { z } from "zod";
import { formatZodError, normalizeTags } from "./schema-utils.js";
import { WORK_LOG_KINDS } from "./types.js";
import type { WorkLogCreateInput, WorkLogUpdateInput } from "./types.js";

const FUTURE_TOLERANCE_MS = 60_000;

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

const participantsSchema = z.array(
  z.string({ error: "Participants must be an array of strings." }),
);

const notesSchema = z
  .string({ error: "Notes must be a string." })
  .max(20000, "Notes must be at most 20000 characters.")
  .nullable();

const occurredAtSchema = z
  .string({ error: "Occurred time must be an ISO 8601 timestamp." })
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
  projectId: projectIdSchema.optional(),
  durationMinutes: durationMinutesSchema.optional(),
  participants: participantsSchema.default([]).transform(normalizeTags),
  notes: notesSchema.optional(),
  occurredAt: occurredAtSchema.optional(),
});

export const workLogUpdateSchema = z
  .object({
    summary: summarySchema.optional(),
    kind: workLogKindSchema.optional(),
    projectId: projectIdSchema.optional(),
    durationMinutes: durationMinutesSchema.optional(),
    participants: participantsSchema.transform(normalizeTags).optional(),
    addParticipants: participantsSchema.transform(normalizeTags).optional(),
    removeParticipants: participantsSchema.transform(normalizeTags).optional(),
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

export function parseWorkLogCreateInput(value: unknown): WorkLogCreateInput | { error: string } {
  const parsed = workLogCreateSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}

export function parseWorkLogUpdateInput(value: unknown): WorkLogUpdateInput | { error: string } {
  const parsed = workLogUpdateSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}
