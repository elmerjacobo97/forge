import { z } from "zod";
import { formatZodError } from "./schema-utils.js";
import { COLUMNS, COMMENT_AUTHORS, COMPLEXITY_LEVELS, PRIORITIES } from "./types.js";
import type {
  TicketCommentInput,
  TicketCreateInput,
  TicketMoveInput,
  TicketReportInput,
  TicketTimeAdjustInput,
  TicketUpdateInput,
} from "./types.js";

const prioritySchema = z.enum(PRIORITIES, {
  error: `Priority must be one of: ${PRIORITIES.join(", ")}.`,
});

const complexitySchema = z.enum(COMPLEXITY_LEVELS, {
  error: `Complexity must be one of: ${COMPLEXITY_LEVELS.join(", ")}.`,
});

const PLANNING_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-](\d{2}):(\d{2}))$/i;

function isValidPlanningDate(value: string): boolean {
  const match = value.match(PLANNING_DATE_PATTERN);
  if (!match) return false;

  const [
    ,
    yearText,
    monthText,
    dayText,
    hourText,
    minuteText,
    secondText,
    zone,
    zoneHour,
    zoneMinute,
  ] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText ?? "0");
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth[month - 1] ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }
  if (zone.toUpperCase() !== "Z" && (Number(zoneHour) > 23 || Number(zoneMinute) > 59)) {
    return false;
  }
  return Number.isFinite(Date.parse(value));
}

const planningDateSchema = z
  .string({ error: "Date must be an ISO 8601 timestamp with an offset." })
  .trim()
  .refine(isValidPlanningDate, {
    message: "Date must be a valid ISO 8601 timestamp with an explicit offset.",
  });

const columnSchema = z.enum(COLUMNS, {
  error: `Column must be one of: ${COLUMNS.join(", ")}.`,
});

const commentAuthorSchema = z.enum(COMMENT_AUTHORS, {
  error: `Author must be one of: ${COMMENT_AUTHORS.join(", ")}.`,
});

const projectIdSchema = z
  .string({ error: "Project id is required (--project-id)." })
  .trim()
  .min(1, "Project id is required (--project-id).");

const titleSchema = z
  .string({ error: "Title is required (--title)." })
  .trim()
  .min(1, "Title is required.")
  .max(120, "Title must be at most 120 characters.");

const descriptionSchema = z
  .string({ error: "Description must be a string (--description)." })
  .trim()
  .max(2000, "Description must be at most 2000 characters.");

const responsibleNameSchema = z
  .string({ error: "Responsible name must be a string (--responsible)." })
  .trim()
  .min(1, "Responsible name must not be empty.")
  .max(120, "Responsible name must be at most 120 characters.");

const branchSchema = z
  .string({ error: "Branch must be a string (--branch)." })
  .trim()
  .min(1, "Branch must be at least 1 character.")
  .max(200, "Branch must be at most 200 characters.");

const prUrlSchema = z
  .string({ error: "PR URL must be a string (--pr-url)." })
  .trim()
  .max(2048, "PR URL must be at most 2048 characters.")
  .regex(/^https?:\/\//i, "PR URL must start with http:// or https://.");

const commentBodySchema = z
  .string({ error: "Comment body is required (--body)." })
  .trim()
  .min(1, "Comment body is required (--body).")
  .max(5000, "Comment body must be at most 5000 characters.");

export const ticketCreateSchema = z
  .object({
    projectId: projectIdSchema,
    title: titleSchema,
    description: descriptionSchema,
    priority: prioritySchema,
    column: columnSchema,
    responsibleName: responsibleNameSchema.optional(),
    startDate: planningDateSchema.optional(),
    dueDate: planningDateSchema.optional(),
    complexity: complexitySchema.optional(),
  })
  .refine(
    (value) =>
      !value.startDate ||
      !value.dueDate ||
      Date.parse(value.startDate) <= Date.parse(value.dueDate),
    { message: "Start date must be on or before due date.", path: ["dueDate"] },
  );

export const ticketUpdateSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    priority: prioritySchema.optional(),
    branch: branchSchema.optional(),
    prUrl: prUrlSchema.optional(),
    clearBranch: z.boolean().optional(),
    clearPrUrl: z.boolean().optional(),
    responsibleName: responsibleNameSchema.optional(),
    clearResponsible: z.boolean().optional(),
    startDate: planningDateSchema.optional(),
    dueDate: planningDateSchema.optional(),
    complexity: complexitySchema.optional(),
    clearStartDate: z.boolean().optional(),
    clearDueDate: z.boolean().optional(),
    clearComplexity: z.boolean().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message:
      "Provide at least one field to update (--title, --description, --priority, --branch, --pr-url, or --responsible).",
  })
  .refine((value) => !(value.responsibleName !== undefined && value.clearResponsible === true), {
    message: "Use either --responsible or --clear-responsible, not both.",
  })
  .superRefine((value, context) => {
    const planningFields = [
      ["startDate", "clearStartDate", "Start Date"],
      ["dueDate", "clearDueDate", "Due Date"],
      ["complexity", "clearComplexity", "Complexity"],
    ] as const;

    for (const [field, clearField, label] of planningFields) {
      if (value[field] !== undefined && value[clearField] === true) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: `Cannot set and clear ${label} in the same update.`,
        });
      }
    }

    if (
      value.startDate !== undefined &&
      value.dueDate !== undefined &&
      Date.parse(value.startDate) > Date.parse(value.dueDate)
    ) {
      context.addIssue({
        code: "custom",
        path: ["dueDate"],
        message: "Start date must be on or before due date.",
      });
    }
  });

export const ticketMoveSchema = z.object({
  id: z.string({ error: "Ticket id is required." }).trim().min(1, "Ticket id is required."),
  column: columnSchema,
  branch: branchSchema.optional(),
  prUrl: prUrlSchema.optional(),
  clearBranch: z.boolean().optional(),
  clearPrUrl: z.boolean().optional(),
});

export const ticketCommentSchema = z.object({
  body: commentBodySchema,
  author: commentAuthorSchema.default("user"),
});

const DURATION_PATTERN = /^(?:(\d+)h)?(?:(\d+)m)?$/i;

export function parseDurationMs(value: string): number | { error: string } {
  const match = value.trim().match(DURATION_PATTERN);
  if (!match || (match[1] === undefined && match[2] === undefined)) {
    return { error: "Duration must look like 1h30m or 90m." };
  }

  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const durationMs = (hours * 60 + minutes) * 60_000;
  if (!Number.isSafeInteger(durationMs)) {
    return { error: "Duration is too large." };
  }
  return durationMs;
}

const stopAtSchema = z
  .string({ error: "Stop time must be 'now' or an ISO 8601 timestamp (--stop-at)." })
  .trim()
  .refine((value) => value.toLowerCase() === "now" || !Number.isNaN(Date.parse(value)), {
    message: "Stop time must be 'now' or a valid ISO 8601 timestamp.",
  });

const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseLocalDate(value: string): { year: number; month: number; day: number } | null {
  const match = value.match(LOCAL_DATE_PATTERN);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) {
    return null;
  }
  return { year, month, day };
}

function todayLocalDateString(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function resolveOptionalDateToEndedAt(value: string): { endedAt?: string } | { error: string } {
  const parts = parseLocalDate(value);
  if (!parts) {
    return { error: "Date must be a valid YYYY-MM-DD date (--date)." };
  }
  const today = todayLocalDateString();
  if (value > today) {
    return { error: "Date cannot be in the future." };
  }
  if (value === today) {
    return {};
  }
  return {
    endedAt: new Date(parts.year, parts.month - 1, parts.day, 23, 59, 59).toISOString(),
  };
}

const TIME_ADJUST_ACTION_MESSAGE =
  "Provide exactly one of --set, --set-total, --remove-last, --stop-at, --stop-with, --add, --update-entry or --delete-entry.";

export const ticketTimeAdjustSchema = z
  .object({
    id: z.string({ error: "Ticket id is required." }).trim().min(1, "Ticket id is required."),
    set: z
      .string({ error: "Duration must be a string (--set)." })
      .trim()
      .min(1, "Duration must not be empty (--set).")
      .optional(),
    setTotal: z
      .string({ error: "Duration must be a string (--set-total)." })
      .trim()
      .min(1, "Duration must not be empty (--set-total).")
      .optional(),
    removeLast: z.boolean().optional(),
    stopAt: stopAtSchema.optional(),
    stopWith: z
      .string({ error: "Duration must be a string (--stop-with)." })
      .trim()
      .min(1, "Duration must not be empty (--stop-with).")
      .optional(),
    add: z
      .string({ error: "Duration must be a string (--add)." })
      .trim()
      .min(1, "Duration must not be empty (--add).")
      .optional(),
    date: z
      .string({ error: "Date must be a YYYY-MM-DD string (--date)." })
      .trim()
      .min(1, "Date must not be empty (--date).")
      .optional(),
    endedAt: z
      .string({ error: "End time must be an ISO 8601 timestamp." })
      .trim()
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: "End time must be a valid ISO 8601 timestamp.",
      })
      .optional(),
    updateEntry: z
      .object({
        entryId: z
          .string({ error: "Time entry id is required." })
          .trim()
          .min(1, "Time entry id is required."),
        duration: z
          .string({ error: "Duration must be a string (--update-entry)." })
          .trim()
          .min(1, "Duration must not be empty (--update-entry)."),
      })
      .optional(),
    deleteEntry: z
      .string({ error: "Time entry id is required (--delete-entry)." })
      .trim()
      .min(1, "Time entry id is required (--delete-entry).")
      .optional(),
  })
  .superRefine((value, context) => {
    const provided = [
      value.set !== undefined,
      value.setTotal !== undefined,
      value.removeLast === true,
      value.stopAt !== undefined,
      value.stopWith !== undefined,
      value.add !== undefined,
      value.updateEntry !== undefined,
      value.deleteEntry !== undefined,
    ].filter(Boolean).length;

    if (provided !== 1) {
      context.addIssue({
        code: "custom",
        message: TIME_ADJUST_ACTION_MESSAGE,
      });
      return;
    }

    if ((value.date !== undefined || value.endedAt !== undefined) && value.add === undefined) {
      context.addIssue({
        code: "custom",
        message: "--date and endedAt can only be used with --add.",
      });
      return;
    }

    if (value.date !== undefined && value.endedAt !== undefined) {
      context.addIssue({
        code: "custom",
        message: "Use either --date or endedAt, not both.",
      });
      return;
    }

    if (value.date !== undefined) {
      const resolved = resolveOptionalDateToEndedAt(value.date);
      if ("error" in resolved) {
        context.addIssue({ code: "custom", message: resolved.error });
      }
    }

    if (value.endedAt !== undefined && Date.parse(value.endedAt) > Date.now() + 60_000) {
      context.addIssue({ code: "custom", message: "End time cannot be in the future." });
    }

    const durationInput =
      value.set ?? value.setTotal ?? value.stopWith ?? value.add ?? value.updateEntry?.duration;
    if (durationInput !== undefined) {
      const duration = parseDurationMs(durationInput);
      if (typeof duration !== "number") {
        context.addIssue({ code: "custom", message: duration.error });
      } else if ((value.stopWith !== undefined || value.add !== undefined) && duration <= 0) {
        context.addIssue({ code: "custom", message: "Duration must be greater than zero." });
      }
    }
  });

const reportDaysSchema = z.coerce
  .number({ error: "Days must be a number (--days)." })
  .int("Days must be an integer.")
  .min(1, "Days must be between 1 and 90.")
  .max(90, "Days must be between 1 and 90.");

const isoDateTimeSchema = z
  .string({ error: "Date must be an ISO 8601 string (--since/--until)." })
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Date must be a valid ISO 8601 timestamp.",
  });

export const ticketReportSchema = z
  .object({
    days: reportDaysSchema.default(7),
    since: isoDateTimeSchema.optional(),
    until: isoDateTimeSchema.optional(),
    projectId: z.string().trim().min(1, "Project id must not be empty.").optional(),
    columns: z.array(columnSchema).optional(),
  })
  .refine(
    (value) => !value.since || !value.until || Date.parse(value.since) < Date.parse(value.until),
    { message: "--since must be earlier than --until." },
  );

export function parseTicketCreateInput(value: unknown): TicketCreateInput | { error: string } {
  const parsed = ticketCreateSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}

export function parseTicketUpdateInput(value: unknown): TicketUpdateInput | { error: string } {
  const parsed = ticketUpdateSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}

export function parseTicketMoveInput(value: unknown): TicketMoveInput | { error: string } {
  const parsed = ticketMoveSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}

export function parseTicketCommentInput(value: unknown): TicketCommentInput | { error: string } {
  const parsed = ticketCommentSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}

export function parseTicketTimeAdjustInput(
  value: unknown,
): TicketTimeAdjustInput | { error: string } {
  const parsed = ticketTimeAdjustSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }

  const { id, set, setTotal, removeLast, stopAt, stopWith, add, date, endedAt, updateEntry, deleteEntry } =
    parsed.data;

  if (set !== undefined) {
    const durationMs = parseDurationMs(set);
    if (typeof durationMs !== "number") {
      return { error: durationMs.error };
    }
    return { id, set: durationMs };
  }

  if (setTotal !== undefined) {
    const durationMs = parseDurationMs(setTotal);
    if (typeof durationMs !== "number") {
      return { error: durationMs.error };
    }
    return { id, setTotal: durationMs };
  }

  if (stopWith !== undefined) {
    const durationMs = parseDurationMs(stopWith);
    if (typeof durationMs !== "number") {
      return { error: durationMs.error };
    }
    return { id, stopWith: durationMs };
  }

  if (removeLast === true) {
    return { id, removeLast: true };
  }

  if (stopAt !== undefined) {
    return { id, stopAt: stopAt.toLowerCase() === "now" ? new Date().toISOString() : stopAt };
  }

  if (add !== undefined) {
    const durationMs = parseDurationMs(add);
    if (typeof durationMs !== "number") {
      return { error: durationMs.error };
    }
    if (date !== undefined) {
      const resolved = resolveOptionalDateToEndedAt(date);
      if ("error" in resolved) {
        return { error: resolved.error };
      }
      return resolved.endedAt !== undefined
        ? { id, add: durationMs, endedAt: resolved.endedAt }
        : { id, add: durationMs };
    }
    return endedAt !== undefined ? { id, add: durationMs, endedAt } : { id, add: durationMs };
  }

  if (updateEntry !== undefined) {
    const durationMs = parseDurationMs(updateEntry.duration);
    if (typeof durationMs !== "number") {
      return { error: durationMs.error };
    }
    return { id, updateEntry: { entryId: updateEntry.entryId, durationMs } };
  }

  if (deleteEntry !== undefined) {
    return { id, deleteEntry };
  }

  return { error: TIME_ADJUST_ACTION_MESSAGE };
}

export function parseTicketReportInput(value: unknown): TicketReportInput | { error: string } {
  const parsed = ticketReportSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}

export function parseColumnId(value: unknown): (typeof COLUMNS)[number] | { error: string } {
  const parsed = columnSchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}

export function parsePriority(value: unknown): (typeof PRIORITIES)[number] | { error: string } {
  const parsed = prioritySchema.safeParse(value);
  if (!parsed.success) {
    return { error: formatZodError(parsed.error) };
  }
  return parsed.data;
}
