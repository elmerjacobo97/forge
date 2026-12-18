import { DOC_KINDS, DOC_STATUSES } from "@forge/core";
import { z } from "zod";

const qSchema = z.string().trim();
const tagSchema = z.string();
const projectSchema = z.union([z.uuid(), z.literal("all")]);
const kindSchema = z.union([z.enum(DOC_KINDS), z.literal("all")]);
const statusSchema = z.union([z.enum(DOC_STATUSES), z.literal("all")]);
const docSchema = z.uuid().optional();

export const noteFiltersSchema = z.object({
  q: qSchema,
  tag: tagSchema,
  project: projectSchema,
  kind: kindSchema,
  status: statusSchema,
  doc: docSchema,
});

export type NoteFilters = z.infer<typeof noteFiltersSchema>;

const DEFAULT_FILTERS: NoteFilters = {
  q: "",
  tag: "all",
  project: "all",
  kind: "all",
  status: "all",
  doc: undefined,
};

function param(
  searchParams: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const value = searchParams[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function parseField<T>(schema: z.ZodType<T>, value: unknown, fallback: T): T {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

export function parseNoteFilters(
  searchParams: Record<string, string | string[] | undefined>,
): NoteFilters {
  return {
    q: parseField(qSchema, param(searchParams, "q"), DEFAULT_FILTERS.q),
    tag: parseField(tagSchema, param(searchParams, "tag"), DEFAULT_FILTERS.tag),
    project: parseField(projectSchema, param(searchParams, "project"), DEFAULT_FILTERS.project),
    kind: parseField(kindSchema, param(searchParams, "kind"), DEFAULT_FILTERS.kind),
    status: parseField(statusSchema, param(searchParams, "status"), DEFAULT_FILTERS.status),
    doc: parseField(docSchema, param(searchParams, "doc"), DEFAULT_FILTERS.doc),
  };
}
