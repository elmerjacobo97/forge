import {
  COLUMNS,
  PRIORITIES,
  docKindSchema,
  docStatusSchema,
  noteCreateSchema,
  noteUpdateSchema,
  normalizeTags,
  postCreateSchema,
  postDateSchema,
  postStatusSchema,
  postUpdateSchema,
  projectCreateSchema,
  resourceCreateSchema,
  ticketCreateSchema,
  ticketUpdateSchema,
  workLogCreateSchema,
  workLogKindSchema,
  workLogUpdateSchema,
} from "@forge/core";
import { z } from "zod";

const projectIdSchema = z.string().trim().min(1, "Project id is required.");
const ticketIdSchema = z.string().trim().min(1, "Ticket id is required.");
const columnSchema = z.enum(COLUMNS);
const prioritySchema = z.enum(PRIORITIES);
const titleSchema = z
  .string()
  .trim()
  .min(1, "Title is required.")
  .max(120, "Title must be at most 120 characters.");
const descriptionSchema = z
  .string()
  .trim()
  .max(2000, "Description must be at most 2000 characters.");
const branchSchema = z
  .string()
  .trim()
  .min(1, "Branch must be at least 1 character.")
  .max(200, "Branch must be at most 200 characters.");
const prUrlSchema = z
  .string()
  .trim()
  .max(2048, "PR URL must be at most 2048 characters.")
  .regex(/^https?:\/\//i, "PR URL must start with http:// or https://.");
const commentBodySchema = z
  .string()
  .trim()
  .min(1, "Comment body is required.")
  .max(5000, "Comment body must be at most 5000 characters.");
const isoDateTimeSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Date must be a valid ISO 8601 timestamp.");

export const getProjectInput = {
  projectId: projectIdSchema,
};

export const createProjectInput = {
  name: projectCreateSchema.shape.name,
  description: projectCreateSchema.shape.description
    .default("")
    .describe("Only what the user asked for, polished. Leave empty if the user gave no detail."),
};

export const listTicketsInput = {
  projectId: projectIdSchema,
  column: columnSchema.optional(),
};

export const nextTicketInput = {
  projectId: projectIdSchema.optional(),
};

export const getTicketInput = {
  ticketId: ticketIdSchema,
};

export const activityReportInput = {
  days: z.number().int().min(1).max(90).default(7),
  since: isoDateTimeSchema.optional(),
  until: isoDateTimeSchema.optional(),
  projectId: projectIdSchema.optional(),
  columns: z.array(columnSchema).optional(),
};

export const createTicketInput = z
  .object({
    projectId: projectIdSchema,
    title: titleSchema,
    description: descriptionSchema
      .default("")
      .describe(
        "Only what the user asked for, polished. Do not invent acceptance criteria, platforms, or test steps. Leave empty if the user gave no detail.",
      ),
    column: columnSchema.default("backlog"),
    priority: prioritySchema.default("med"),
    responsibleName: z.string().trim().min(1).max(120).optional(),
    startDate: ticketCreateSchema.shape.startDate,
    dueDate: ticketCreateSchema.shape.dueDate,
    complexity: ticketCreateSchema.shape.complexity,
  })
  .refine(
    (value) =>
      !value.startDate ||
      !value.dueDate ||
      Date.parse(value.startDate) <= Date.parse(value.dueDate),
    { message: "Start date must be on or before due date.", path: ["dueDate"] },
  );

export const moveTicketInput = {
  ticketId: ticketIdSchema,
  column: columnSchema,
  branch: branchSchema.optional(),
  prUrl: prUrlSchema.optional(),
  clearBranch: z.boolean().optional(),
  clearPrUrl: z.boolean().optional(),
};

export const updateTicketInput = z
  .strictObject({
    ticketId: ticketIdSchema,
    branch: branchSchema.optional(),
    prUrl: prUrlSchema.optional(),
    clearBranch: z.boolean().optional(),
    clearPrUrl: z.boolean().optional(),
    responsibleName: z.string().trim().min(1).max(120).optional(),
    clearResponsible: z.boolean().optional(),
    startDate: ticketUpdateSchema.shape.startDate,
    dueDate: ticketUpdateSchema.shape.dueDate,
    complexity: ticketUpdateSchema.shape.complexity,
    clearStartDate: ticketUpdateSchema.shape.clearStartDate,
    clearDueDate: ticketUpdateSchema.shape.clearDueDate,
    clearComplexity: ticketUpdateSchema.shape.clearComplexity,
  })
  .refine(
    (value) =>
      value.branch !== undefined ||
      value.prUrl !== undefined ||
      value.clearBranch !== undefined ||
      value.clearPrUrl !== undefined ||
      value.responsibleName !== undefined ||
      value.clearResponsible !== undefined ||
      value.startDate !== undefined ||
      value.dueDate !== undefined ||
      value.complexity !== undefined ||
      value.clearStartDate !== undefined ||
      value.clearDueDate !== undefined ||
      value.clearComplexity !== undefined,
    {
      message: "Provide at least one handoff, responsible-name, or planning field to update.",
    },
  )
  .refine((value) => !(value.responsibleName !== undefined && value.clearResponsible === true), {
    message: "Use either responsibleName or clearResponsible, not both.",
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

export const addTicketCommentInput = {
  ticketId: ticketIdSchema,
  body: commentBodySchema,
};

export const ticketIdInput = {
  ticketId: ticketIdSchema,
};

const durationSchema = z.string().trim().min(1, "Duration must not be empty.");
const localDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be a YYYY-MM-DD date.");

export const listTicketTimeEntriesInput = ticketIdInput;

// Cross-field rules (exactly one action, durations, dates) are enforced by parseTicketTimeAdjustInput.
export const adjustTicketTimeInput = {
  ticketId: ticketIdSchema,
  set: durationSchema.optional(),
  setTotal: durationSchema.optional(),
  removeLast: z.boolean().optional(),
  stopAt: z.string().trim().min(1).optional(),
  stopWith: durationSchema.optional(),
  add: durationSchema
    .optional()
    .describe("Log a manual session of this duration (> 0), in any column and from 0m."),
  date: localDateSchema
    .optional()
    .describe(
      "Local day the manual session ended (YYYY-MM-DD, not in the future). Defaults to today. Only with add.",
    ),
  endedAt: isoDateTimeSchema
    .optional()
    .describe(
      "ISO 8601 end time for the manual session, not in the future. Only with add; use either date or endedAt.",
    ),
  updateEntry: z
    .object({
      entryId: z.string().trim().min(1, "Time entry id is required."),
      duration: durationSchema,
    })
    .optional()
    .describe("Rewrite one session by id; duration 0m removes it."),
  deleteEntry: z
    .string()
    .trim()
    .min(1, "Time entry id is required.")
    .optional()
    .describe("Delete one session by id."),
};

const resourceShape = resourceCreateSchema.shape;
const resourceIdSchema = z.string().trim().min(1, "Resource id is required.");
const resourceTagsSchema = z.array(z.string().trim().min(1, "Tag must not be empty."));

export const listResourcesInput = z
  .object({
    limit: z.number().int().min(1).optional(),
    offset: z.number().int().min(0).optional(),
    category: resourceShape.category.optional(),
  })
  .refine((value) => value.offset === undefined || value.limit !== undefined, {
    message: "Offset requires limit.",
    path: ["offset"],
  });

export const resourceIdInput = {
  resourceId: resourceIdSchema,
};

export const createResourceInput = {
  title: resourceShape.title,
  url: resourceShape.url,
  category: resourceShape.category,
  description: resourceShape.description,
  tags: resourceTagsSchema.default([]),
};

export const updateResourceInput = z
  .strictObject({
    resourceId: resourceIdSchema,
    title: resourceShape.title.optional(),
    url: resourceShape.url.optional(),
    category: resourceShape.category.optional(),
    description: resourceShape.description.optional(),
    tags: resourceTagsSchema.optional(),
    addTags: resourceTagsSchema.optional(),
    removeTags: resourceTagsSchema.optional(),
  })
  .refine(
    (value) =>
      Object.entries(value).some(([key, field]) => key !== "resourceId" && field !== undefined),
    { message: "Provide at least one field to update." },
  )
  .refine(
    (value) =>
      value.tags === undefined || (value.addTags === undefined && value.removeTags === undefined),
    { message: "Use tags alone, or addTags and removeTags, not both.", path: ["tags"] },
  );

const noteCreateShape = noteCreateSchema.shape;
const noteUpdateShape = noteUpdateSchema.shape;
const noteIdSchema = z.string().trim().min(1, "Note id is required.");
const noteTagsSchema = z
  .array(z.string().trim().min(1, "Tag must not be empty."))
  .transform(normalizeTags);

export const listNotesInput = z
  .object({
    limit: z.number().int().min(1).optional(),
    offset: z.number().int().min(0).optional(),
    q: z.string().trim().min(1, "Search text must not be empty.").optional(),
    tag: z.string().trim().min(1, "Tag must not be empty.").optional(),
    projectId: z.uuid("Project id must be a valid UUID.").optional(),
    kind: docKindSchema.optional(),
    status: docStatusSchema.optional(),
  })
  .refine((value) => value.offset === undefined || value.limit !== undefined, {
    message: "Offset requires limit.",
    path: ["offset"],
  });

export const noteIdInput = {
  noteId: noteIdSchema,
};

export const createNoteInput = {
  title: noteCreateShape.title,
  content: noteCreateShape.content,
  tags: noteCreateShape.tags,
  projectId: noteCreateShape.projectId,
  kind: noteCreateShape.kind,
  status: noteCreateShape.status,
};

export const updateNoteInput = z
  .strictObject({
    noteId: noteIdSchema,
    title: noteUpdateShape.title,
    content: noteUpdateShape.content,
    tags: noteUpdateShape.tags,
    projectId: noteUpdateShape.projectId,
    kind: noteUpdateShape.kind,
    status: noteUpdateShape.status,
    addTags: noteTagsSchema.optional(),
    removeTags: noteTagsSchema.optional(),
  })
  .refine(
    (value) =>
      Object.entries(value).some(([key, field]) => key !== "noteId" && field !== undefined),
    { message: "Provide at least one field to update." },
  )
  .refine(
    (value) =>
      value.tags === undefined || (value.addTags === undefined && value.removeTags === undefined),
    { message: "Use tags alone, or addTags and removeTags, not both.", path: ["tags"] },
  );

export const listDocsInput = listNotesInput;
export const docIdInput = noteIdInput;
export const createDocInput = createNoteInput;
export const updateDocInput = updateNoteInput;

export const shareDocInput = z
  .object({
    noteId: noteIdSchema,
    enabled: z.boolean(),
    regenerate: z.boolean().optional(),
    commentsEnabled: z.boolean().optional(),
  })
  .refine((value) => value.enabled || !value.regenerate, {
    message: "Cannot regenerate share token while disabling sharing.",
    path: ["regenerate"],
  })
  .refine((value) => value.enabled || value.commentsEnabled === undefined, {
    message: "Cannot change comments while disabling sharing.",
    path: ["commentsEnabled"],
  });

export const shareProjectInput = z
  .object({
    projectId: projectIdSchema,
    enabled: z.boolean(),
    regenerate: z.boolean().optional(),
  })
  .refine((value) => value.enabled || !value.regenerate, {
    message: "Cannot regenerate share token while disabling sharing.",
    path: ["regenerate"],
  });

export const listDocCommentsInput = {
  noteId: noteIdSchema,
};

export const resolveDocCommentInput = {
  commentId: z.uuid("Comment id must be a valid UUID."),
  resolved: z.boolean().default(true),
};

const workLogCreateShape = workLogCreateSchema.shape;
const workLogUpdateShape = workLogUpdateSchema.shape;
const workLogIdSchema = z.string().trim().min(1, "Work log id is required.");

export const listWorkLogsInput = z
  .object({
    from: isoDateTimeSchema.optional(),
    to: isoDateTimeSchema.optional(),
    kind: workLogKindSchema.optional(),
    projectId: z.uuid("Project id must be a valid UUID.").optional(),
    participant: z.string().trim().min(1, "Participant must not be empty.").optional(),
    q: z.string().trim().min(1, "Search text must not be empty.").optional(),
    limit: z.number().int().min(1).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .refine((value) => value.offset === undefined || value.limit !== undefined, {
    message: "Offset requires limit.",
    path: ["offset"],
  });

export const workLogIdInput = {
  workLogId: workLogIdSchema,
};

export const createWorkLogInput = {
  summary: workLogCreateShape.summary,
  kind: workLogCreateShape.kind,
  projectId: workLogCreateShape.projectId,
  durationMinutes: workLogCreateShape.durationMinutes,
  participants: workLogCreateShape.participants,
  notes: workLogCreateShape.notes,
  occurredAt: workLogCreateShape.occurredAt,
};

export const updateWorkLogInput = z
  .strictObject({
    workLogId: workLogIdSchema,
    summary: workLogUpdateShape.summary,
    kind: workLogUpdateShape.kind,
    projectId: workLogUpdateShape.projectId,
    durationMinutes: workLogUpdateShape.durationMinutes,
    participants: workLogUpdateShape.participants,
    addParticipants: workLogUpdateShape.addParticipants,
    removeParticipants: workLogUpdateShape.removeParticipants,
    notes: workLogUpdateShape.notes,
    occurredAt: workLogUpdateShape.occurredAt,
  })
  .refine(
    (value) =>
      Object.entries(value).some(([key, field]) => key !== "workLogId" && field !== undefined),
    { message: "Provide at least one field to update." },
  )
  .refine(
    (value) =>
      value.participants === undefined ||
      (value.addParticipants === undefined && value.removeParticipants === undefined),
    {
      message: "Cannot combine participants with addParticipants or removeParticipants.",
      path: ["participants"],
    },
  );

const postIdSchema = z.string().trim().min(1, "Post id is required.");

export const listPostsInput = z
  .strictObject({
    account: z.string().trim().min(1, "Account must not be empty.").optional(),
    status: postStatusSchema.optional(),
    from: postDateSchema.optional(),
    to: postDateSchema.optional(),
    q: z.string().trim().min(1, "Search text must not be empty.").optional(),
    descending: z.boolean().optional().describe("Latest date first. Default: earliest first."),
    limit: z.number().int().min(1).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .refine((value) => value.offset === undefined || value.limit !== undefined, {
    message: "Offset requires limit.",
    path: ["offset"],
  });

export const postIdInput = {
  postId: postIdSchema,
};

export const createPostInput = postCreateSchema;

export const updatePostInput = z
  .strictObject({ postId: postIdSchema, ...postUpdateSchema.shape })
  .refine(
    (value) =>
      Object.entries(value).some(([key, field]) => key !== "postId" && field !== undefined),
    { message: "Provide at least one field to update." },
  );
