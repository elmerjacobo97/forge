import { z } from "zod";

import { PUBLISHED_POSTS_MAX_VISIBLE, PUBLISHED_POSTS_PAGE_SIZE } from "../config";
import { POST_STATUSES } from "../types";
import { isMonth } from "../utils/dates";

export const POST_VIEWS = ["calendar", "board"] as const;
export type PostView = (typeof POST_VIEWS)[number];

export interface PostFilters {
  view: PostView;
  month: string;
  account: string;
  status: "all" | (typeof POST_STATUSES)[number];
  q: string;
  /** How many published posts the board shows. */
  published: number;
}

export function parsePostFilters(
  searchParams: Record<string, string | string[] | undefined>,
  currentMonth: string,
): PostFilters {
  const schema = z.object({
    view: z.enum(POST_VIEWS).catch("calendar"),
    month: z.string().refine(isMonth).catch(currentMonth),
    account: z.string().min(1).catch("all"),
    status: z.enum(["all", ...POST_STATUSES]).catch("all"),
    q: z.string().trim().catch(""),
    published: z.coerce
      .number()
      .int()
      .min(PUBLISHED_POSTS_PAGE_SIZE)
      .transform((value) => Math.min(value, PUBLISHED_POSTS_MAX_VISIBLE))
      .catch(PUBLISHED_POSTS_PAGE_SIZE),
  });
  return schema.parse(searchParams);
}

export function buildPostsQuery(filters: PostFilters, currentMonth: string): string {
  const params = new URLSearchParams();
  const query = filters.q.trim();

  if (filters.view !== "calendar") params.set("view", filters.view);
  if (filters.month !== currentMonth) params.set("month", filters.month);
  if (filters.account !== "all") params.set("account", filters.account);
  if (filters.status !== "all") params.set("status", filters.status);
  if (query) params.set("q", query);
  if (filters.published !== PUBLISHED_POSTS_PAGE_SIZE) {
    params.set("published", String(filters.published));
  }
  return params.toString();
}
