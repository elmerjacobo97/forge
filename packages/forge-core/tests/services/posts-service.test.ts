import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createPostsService, mapRowToPost, POST_COLUMNS } from "../../src/posts-service.js";
import { createTableClient } from "../helpers/table-client.js";

const row = {
  id: "p-1",
  status: "scheduled",
  title: "git bisect",
  account: "@elmerjacobo.dev",
  is_scheduled: true,
  scheduled_on: "2026-12-24",
  scheduled_time: "12:30:00",
  format: "video",
  post_title: null,
  caption: "Línea 1\n\n#git",
  pinned_comment: null,
  asset_path: null,
  music: null,
  keyword: null,
  context: null,
  source_url: null,
  pillar: null,
  category: null,
  goal: null,
  blog_status: "none",
  notes: null,
  views: null,
  likes: null,
  comments: null,
  shares: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

describe("mapRowToPost", () => {
  it("maps the derived status and trims seconds from the time", () => {
    expect(mapRowToPost(row)).toMatchObject({
      status: "scheduled",
      isScheduled: true,
      scheduledOn: "2026-12-24",
      scheduledTime: "12:30",
      caption: "Línea 1\n\n#git",
    });
  });

  it("rejects malformed rows", () => {
    expect(() => mapRowToPost({ ...row, status: "in_production" })).toThrow(/Invalid post row/);
  });
});

describe("postsService", () => {
  it("lists with filters, escapes the search, and puts undated posts last", async () => {
    const calls: [string, unknown[]][] = [];
    const query: unknown = new Proxy(
      {},
      {
        get: (_target, method: string) =>
          method === "then"
            ? (resolve: (value: unknown) => unknown) => resolve({ data: [row], error: null })
            : (...args: unknown[]) => {
                calls.push([method, args]);
                return query;
              },
      },
    );
    const client = { from: vi.fn(() => query) } as unknown as SupabaseClient;

    const posts = await createPostsService({ client }).list({
      account: "@elmerjacobo.dev",
      status: "published",
      from: "2026-12-01",
      to: "2026-12-31",
      q: "50%",
    });

    expect(posts).toHaveLength(1);
    expect(calls).toContainEqual(["select", [POST_COLUMNS]]);
    expect(calls).toContainEqual(["eq", ["status", "published"]]);
    expect(calls).toContainEqual(["gte", ["scheduled_on", "2026-12-01"]]);
    expect(calls).toContainEqual(["lte", ["scheduled_on", "2026-12-31"]]);
    expect(calls).toContainEqual([
      "order",
      ["scheduled_on", { ascending: true, nullsFirst: false }],
    ]);
    const search = calls.find(([method]) => method === "or")?.[1][0];
    expect(search).toContain('caption.ilike."%50\\\\%%"');
  });

  it("sends only the changed columns", async () => {
    const { client, tables } = createTableClient({ posts: [row] });

    await createPostsService({ client }).update("p-1", { scheduledOn: "2026-12-26" });

    expect(tables.posts?.[0]).toEqual({ ...row, scheduled_on: "2026-12-26" });
  });

  it("does not let a scheduled post lose its date", async () => {
    const { client, tables } = createTableClient({ posts: [row] });

    await expect(
      createPostsService({ client }).update("p-1", { scheduledOn: null }),
    ).rejects.toThrow("A scheduled post needs a date.");
    expect(tables.posts?.[0]).toEqual(row);
  });

  it("reports a missing post", async () => {
    const { client } = createTableClient({ posts: [] });
    await expect(createPostsService({ client }).delete("nope")).rejects.toThrow("Post not found.");
  });
});
