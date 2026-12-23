import "server-only";

import { createPostsService, mapRowToPost, POST_COLUMNS } from "@forge/core";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PostFilters } from "../schemas/post-filters";
import type { Post } from "../types";
import { getMonthGridDays } from "../utils/dates";

export interface PostsPageData {
  posts: Post[];
  hasMorePublished: boolean;
}

async function corePosts() {
  return createPostsService({ client: await createSupabaseServerClient() });
}

type CorePostsService = Awaited<ReturnType<typeof corePosts>>;

function sharedFilters({ account, q }: PostFilters) {
  return { account: account === "all" ? undefined : account, q: q || undefined };
}

async function fetchCalendar(
  service: CorePostsService,
  filters: PostFilters,
): Promise<PostsPageData> {
  const days = getMonthGridDays(filters.month);
  const posts = await service.list({
    ...sharedFilters(filters),
    status: filters.status === "all" ? undefined : filters.status,
    from: days[0],
    to: days[days.length - 1],
  });
  return { posts, hasMorePublished: false };
}

async function fetchBoard(service: CorePostsService, filters: PostFilters): Promise<PostsPageData> {
  const shared = sharedFilters(filters);
  const [ideas, scheduled, published] = await Promise.all([
    service.list({ ...shared, status: "idea" }),
    service.list({ ...shared, status: "scheduled" }),
    // One extra row tells whether there are more to load.
    service.list({
      ...shared,
      status: "published",
      descending: true,
      limit: filters.published + 1,
    }),
  ]);
  return {
    posts: [...ideas, ...scheduled, ...published.slice(0, filters.published)],
    hasMorePublished: published.length > filters.published,
  };
}

export const postsService = {
  async fetchPage(filters: PostFilters): Promise<PostsPageData> {
    const service = await corePosts();
    return filters.view === "board"
      ? fetchBoard(service, filters)
      : fetchCalendar(service, filters);
  },

  async findPost(id: string): Promise<Post | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("posts")
      .select(POST_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error("Failed to load post.");
    return data ? mapRowToPost(data) : null;
  },

  /** Accounts in use, the most recently used first. */
  async listAccounts(): Promise<string[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("posts")
      .select("account")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Failed to load accounts.");
    return [...new Set(data.map((row) => String(row.account)))];
  },

  async createPost(input: Parameters<CorePostsService["create"]>[0]): Promise<Post> {
    return (await corePosts()).create(input);
  },

  async updatePost(id: string, input: Parameters<CorePostsService["update"]>[1]): Promise<Post> {
    return (await corePosts()).update(id, input);
  },

  async deletePost(id: string): Promise<void> {
    await (await corePosts()).delete(id);
  },
};
