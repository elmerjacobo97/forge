import type { Post, PostFields, PostUpdateInput } from "../types";

const COUNT_FIELDS = ["views", "likes", "comments", "shares"] as const;

type CountField = (typeof COUNT_FIELDS)[number];

/** What the form edits: every field is text, and an empty one means "not set". */
export type PostDraft = Record<Exclude<keyof PostFields, "isScheduled">, string> & {
  isScheduled: boolean;
};

export function toPostDraft(post: Partial<PostFields>): PostDraft {
  const text = (value: string | number | null | undefined) => String(value ?? "");
  return {
    title: text(post.title),
    account: text(post.account),
    isScheduled: post.isScheduled ?? false,
    scheduledOn: text(post.scheduledOn),
    scheduledTime: text(post.scheduledTime),
    format: text(post.format),
    postTitle: text(post.postTitle),
    caption: text(post.caption),
    pinnedComment: text(post.pinnedComment),
    assetPath: text(post.assetPath),
    music: text(post.music),
    keyword: text(post.keyword),
    context: text(post.context),
    sourceUrl: text(post.sourceUrl),
    pillar: text(post.pillar),
    category: text(post.category),
    goal: text(post.goal),
    blogStatus: post.blogStatus ?? "none",
    notes: text(post.notes),
    views: text(post.views),
    likes: text(post.likes),
    comments: text(post.comments),
    shares: text(post.shares),
  };
}

function toFieldValue(field: keyof PostDraft, value: string | boolean): unknown {
  if (typeof value === "boolean") return value;
  if (value.trim() === "") return field === "title" || field === "account" ? "" : null;
  return COUNT_FIELDS.includes(field as CountField) ? Number(value) : value;
}

/**
 * Only the fields that differ from the saved post, so a save does not undo what an agent
 * changed in other fields while the form was open. The server validates the values.
 */
export function getPostChanges(draft: PostDraft, saved: Post | null): PostUpdateInput {
  const original = toPostDraft(saved ?? {});
  const changedFields = (Object.keys(draft) as (keyof PostDraft)[]).filter(
    (field) => draft[field] !== original[field],
  );
  return Object.fromEntries(
    changedFields.map((field) => [field, toFieldValue(field, draft[field])]),
  );
}
