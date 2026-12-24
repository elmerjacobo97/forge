import { z } from "zod";
import { formatZodError } from "./schema-utils.js";
import { POST_BLOG_STATUSES, POST_FORMATS, POST_STATUSES } from "./types.js";
import type { PostCreateInput, PostUpdateInput } from "./types.js";

export const postStatusSchema = z.enum(POST_STATUSES, {
  error: `Status must be one of ${POST_STATUSES.join(", ")}.`,
});

export const postDateSchema = z.iso.date({ error: "Date must be YYYY-MM-DD." });

/** Keeps the text exactly as written, so copied captions match; blank text means empty. */
function optionalText(label: string, max: number) {
  return z
    .string({ error: `${label} must be a string.` })
    .max(max, `${label} must be at most ${max} characters.`)
    .transform((value) => (value.trim() === "" ? null : value))
    .nullable();
}

function metric(label: string) {
  const message = `${label} must be a whole number, 0 or more.`;
  return z.number({ error: message }).int(message).min(0, message).nullable();
}

/** Strict, so a misspelled field fails instead of being lost. */
const postFieldsSchema = z.strictObject({
  title: z
    .string({ error: "Title is required." })
    .trim()
    .min(2, "Title must be at least 2 characters.")
    .max(240, "Title must be at most 240 characters."),
  account: z
    .string({ error: "Account is required." })
    .trim()
    .min(1, "Account is required.")
    .max(80, "Account must be at most 80 characters."),
  isScheduled: z.boolean({ error: "Scheduled must be true or false." }).optional(),
  scheduledOn: postDateSchema.nullable().optional(),
  scheduledTime: z
    .string({ error: "Time must be HH:MM." })
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM.")
    .nullable()
    .optional(),
  format: z
    .enum(POST_FORMATS, { error: `Format must be one of ${POST_FORMATS.join(", ")}.` })
    .nullable()
    .optional(),
  postTitle: optionalText("TikTok title", 500).optional(),
  caption: optionalText("Caption", 5000).optional(),
  pinnedComment: optionalText("Pinned comment", 1000).optional(),
  assetPath: optionalText("Asset path", 1000).optional(),
  music: optionalText("Music", 240).optional(),
  keyword: optionalText("Keyword", 240).optional(),
  context: optionalText("Context", 240).optional(),
  sourceUrl: z
    .url({ protocol: /^https?$/, error: "Source must be a valid http or https URL." })
    .max(2000, "Source must be at most 2000 characters.")
    .nullable()
    .optional(),
  pillar: optionalText("Pillar", 80).optional(),
  category: optionalText("Category", 80).optional(),
  goal: optionalText("Goal", 80).optional(),
  blogStatus: z
    .enum(POST_BLOG_STATUSES, {
      error: `Blog status must be one of ${POST_BLOG_STATUSES.join(", ")}.`,
    })
    .optional(),
  notes: optionalText("Notes", 50000).optional(),
  views: metric("Views").optional(),
  likes: metric("Likes").optional(),
  comments: metric("Comments").optional(),
  shares: metric("Shares").optional(),
});

type Schedule = Pick<PostUpdateInput, "isScheduled" | "scheduledOn" | "scheduledTime">;

/** Same rule as the table constraints, checked first to give a readable message. */
export function postScheduleIssue(post: Schedule): string | null {
  if (post.scheduledOn) return null;
  if (post.isScheduled) return "A scheduled post needs a date.";
  return post.scheduledTime ? "A post with a time needs a date." : null;
}

export const postCreateSchema = postFieldsSchema.superRefine((post, context) => {
  const issue = postScheduleIssue(post);
  if (issue) context.addIssue({ code: "custom", message: issue, path: ["scheduledOn"] });
});

export const postUpdateSchema = postFieldsSchema
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update.",
  });

export function parsePostCreateInput(value: unknown): PostCreateInput | { error: string } {
  const parsed = postCreateSchema.safeParse(value);
  return parsed.success ? parsed.data : { error: formatZodError(parsed.error) };
}

export function parsePostUpdateInput(value: unknown): PostUpdateInput | { error: string } {
  const parsed = postUpdateSchema.safeParse(value);
  return parsed.success ? parsed.data : { error: formatZodError(parsed.error) };
}
