import { z } from "zod";
import { formatZodError } from "./schema-utils.js";
import { isValidTimeZone, isValidIsoDate, isMonday } from "./journal-dates.js";
import { JOURNAL_KINDS } from "./types.js";
import type { JournalEntryCreateInput, JournalEntryUpdateInput, WeekLogInput } from "./types.js";

const bodySchema = z
  .string({ error: "Body is required." })
  .trim()
  .min(1, "Body is required.")
  .max(2000, "Body must be at most 2000 characters.");

const kindSchema = z.enum(JOURNAL_KINDS, {
  error: `Kind must be one of ${JOURNAL_KINDS.join(", ")}.`,
});

const dateSchema = z
  .string({ error: "Date must be YYYY-MM-DD." })
  .refine(isValidIsoDate, "Date must be a valid YYYY-MM-DD date.");

const projectIdSchema = z.uuid("Project id must be a valid UUID.").nullable();

export const journalEntryCreateSchema = z.object({
  entryDate: dateSchema.optional(),
  kind: kindSchema,
  body: bodySchema,
  projectId: projectIdSchema.optional(),
});

export const journalEntryUpdateSchema = z
  .object({
    entryDate: dateSchema.optional(),
    kind: kindSchema.optional(),
    body: bodySchema.optional(),
    projectId: projectIdSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update.",
  });

export const weekLogInputSchema = z.object({
  weekStart: dateSchema.refine(isMonday, "Week start must be a Monday."),
  timeZone: z.string().refine(isValidTimeZone, "Time zone must be a valid IANA name.").optional(),
  projectId: z.uuid("Project id must be a valid UUID.").optional(),
});

function parse<T>(schema: z.ZodType<T>, value: unknown): T | { error: string } {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : { error: formatZodError(parsed.error) };
}

export function parseJournalEntryCreateInput(
  value: unknown,
): JournalEntryCreateInput | { error: string } {
  return parse(journalEntryCreateSchema, value);
}

export function parseJournalEntryUpdateInput(
  value: unknown,
): JournalEntryUpdateInput | { error: string } {
  return parse(journalEntryUpdateSchema, value);
}

export function parseWeekLogInput(value: unknown): WeekLogInput | { error: string } {
  return parse(weekLogInputSchema, value);
}
