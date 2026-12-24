import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { postScheduleIssue } from "./post-schema.js";
import { formatZodError } from "./schema-utils.js";
import { asRows, throwIfError } from "./supabase-data.js";
import { POST_BLOG_STATUSES, POST_FORMATS, POST_STATUSES } from "./types.js";
import type {
  Post,
  PostCreateInput,
  PostFields,
  PostListOptions,
  PostSummary,
  PostUpdateInput,
} from "./types.js";

const TABLE = "posts";

const COLUMN_BY_FIELD: Record<keyof PostFields, string> = {
  title: "title",
  account: "account",
  isScheduled: "is_scheduled",
  scheduledOn: "scheduled_on",
  scheduledTime: "scheduled_time",
  format: "format",
  postTitle: "post_title",
  caption: "caption",
  pinnedComment: "pinned_comment",
  assetPath: "asset_path",
  music: "music",
  keyword: "keyword",
  context: "context",
  sourceUrl: "source_url",
  pillar: "pillar",
  category: "category",
  goal: "goal",
  blogStatus: "blog_status",
  notes: "notes",
  views: "views",
  likes: "likes",
  comments: "comments",
  shares: "shares",
};

/** `status` is a computed field, so it is only returned when named. */
export const POST_COLUMNS = [
  "id",
  "status",
  ...Object.values(COLUMN_BY_FIELD),
  "created_at",
  "updated_at",
].join(",");

const text = z.string().nullable();
const count = z.number().nullable();

const postRowSchema = z.object({
  id: z.string(),
  status: z.enum(POST_STATUSES),
  title: z.string(),
  account: z.string(),
  is_scheduled: z.boolean(),
  scheduled_on: text,
  scheduled_time: text,
  format: z.enum(POST_FORMATS).nullable(),
  post_title: text,
  caption: text,
  pinned_comment: text,
  asset_path: text,
  music: text,
  keyword: text,
  context: text,
  source_url: text,
  pillar: text,
  category: text,
  goal: text,
  blog_status: z.enum(POST_BLOG_STATUSES),
  notes: text,
  views: count,
  likes: count,
  comments: count,
  shares: count,
  created_at: z.string(),
  updated_at: z.string(),
});

export function mapRowToPost(value: unknown): Post {
  const parsed = postRowSchema.safeParse(value);
  if (!parsed.success) throw new Error(`Invalid post row: ${formatZodError(parsed.error)}`);
  const row = parsed.data;

  return {
    id: row.id,
    status: row.status,
    title: row.title,
    account: row.account,
    isScheduled: row.is_scheduled,
    scheduledOn: row.scheduled_on,
    // Postgres returns HH:MM:SS.
    scheduledTime: row.scheduled_time?.slice(0, 5) ?? null,
    format: row.format,
    postTitle: row.post_title,
    caption: row.caption,
    pinnedComment: row.pinned_comment,
    assetPath: row.asset_path,
    music: row.music,
    keyword: row.keyword,
    context: row.context,
    sourceUrl: row.source_url,
    pillar: row.pillar,
    category: row.category,
    goal: row.goal,
    blogStatus: row.blog_status,
    notes: row.notes,
    views: row.views,
    likes: row.likes,
    comments: row.comments,
    shares: row.shares,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPostSummary(post: Post): PostSummary {
  return {
    id: post.id,
    title: post.title,
    status: post.status,
    account: post.account,
    scheduledOn: post.scheduledOn,
    scheduledTime: post.scheduledTime,
    format: post.format,
    keyword: post.keyword,
    assetPath: post.assetPath,
  };
}

function toRow(input: PostUpdateInput): Record<string, unknown> {
  const fields = Object.keys(COLUMN_BY_FIELD) as (keyof PostFields)[];
  return Object.fromEntries(
    fields
      .filter((field) => input[field] !== undefined)
      .map((field) => [COLUMN_BY_FIELD[field], input[field]]),
  );
}

function buildSearchFilter(q: string): string {
  const pattern = `%${q.replace(/([\\%_])/g, "\\$1")}%`;
  const quoted = `"${pattern.replace(/([\\"])/g, "\\$1")}"`;
  return ["title", "caption", "keyword", "notes"]
    .map((column) => `${column}.ilike.${quoted}`)
    .join(",");
}

function assertSchedule(post: PostUpdateInput): void {
  const issue = postScheduleIssue(post);
  if (issue) throw new Error(issue);
}

export type PostsServiceDeps = { client: SupabaseClient };

export function createPostsService({ client }: PostsServiceDeps) {
  async function get(id: string): Promise<Post> {
    const response = await client.from(TABLE).select(POST_COLUMNS).eq("id", id).maybeSingle();
    throwIfError(response.error, "Failed to get post.");
    if (response.data === null) throw new Error("Post not found.");
    return mapRowToPost(response.data);
  }

  return {
    get,

    /** `from` and `to` are inclusive YYYY-MM-DD dates. Posts without a date come last. */
    async list(options: PostListOptions = {}): Promise<Post[]> {
      let query = client.from(TABLE).select(POST_COLUMNS);
      if (options.account !== undefined) query = query.eq("account", options.account);
      if (options.status !== undefined) query = query.eq("status", options.status);
      if (options.from !== undefined) query = query.gte("scheduled_on", options.from);
      if (options.to !== undefined) query = query.lte("scheduled_on", options.to);
      if (options.q) query = query.or(buildSearchFilter(options.q));
      const ascending = !options.descending;
      query = query
        .order("scheduled_on", { ascending, nullsFirst: false })
        .order("scheduled_time", { ascending, nullsFirst: ascending })
        .order("id", { ascending: true });
      if (options.limit !== undefined) {
        const offset = options.offset ?? 0;
        query = query.range(offset, offset + options.limit - 1);
      }
      const response = await query;
      throwIfError(response.error, "Failed to list posts.");
      return asRows(response.data, "post list").map(mapRowToPost);
    },

    async create(input: PostCreateInput): Promise<Post> {
      assertSchedule(input);
      const response = await client
        .from(TABLE)
        .insert([toRow(input)])
        .select(POST_COLUMNS)
        .single();
      throwIfError(response.error, "Failed to create post.");
      return mapRowToPost(response.data);
    },

    async update(id: string, input: PostUpdateInput): Promise<Post> {
      const changes = toRow(input);
      if (Object.keys(changes).length === 0) {
        throw new Error("Nothing to update. Provide at least one field.");
      }
      assertSchedule({ ...(await get(id)), ...input });
      const response = await client
        .from(TABLE)
        .update(changes)
        .eq("id", id)
        .select(POST_COLUMNS)
        .single();
      throwIfError(response.error, "Failed to update post.");
      return mapRowToPost(response.data);
    },

    async delete(id: string): Promise<void> {
      await get(id);
      const response = await client.from(TABLE).delete().eq("id", id);
      throwIfError(response.error, "Failed to delete post.");
    },
  };
}

export type PostsService = ReturnType<typeof createPostsService>;
