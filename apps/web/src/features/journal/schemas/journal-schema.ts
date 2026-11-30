import { z } from "zod";
import type { JournalKind } from "@forge/core";

export const NO_PROJECT = "none";

export const JOURNAL_KIND_OPTIONS = [
  "meeting",
  "task",
  "other",
] as const satisfies readonly JournalKind[];

export const JOURNAL_KIND_LABELS: Record<JournalKind, string> = {
  meeting: "Meeting",
  task: "Task",
  other: "Other",
};

export const journalFormSchema = z.object({
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date."),
  kind: z.enum(JOURNAL_KIND_OPTIONS),
  body: z
    .string()
    .trim()
    .min(1, "Write something.")
    .max(2000, "Body must be at most 2000 characters."),
  projectId: z.string(),
});

export type JournalFormValues = z.infer<typeof journalFormSchema>;
