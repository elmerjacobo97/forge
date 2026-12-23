import { beforeEach, describe, expect, it, vi } from "vitest";

const list = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@forge/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@forge/core")>()),
  createPostsService: () => ({ list }),
}));

import { parsePostFilters } from "../schemas/post-filters";
import { buildPost } from "../utils/test-post";
import { postsService } from "./posts-service";

beforeEach(() => {
  list.mockReset().mockResolvedValue([]);
});

describe("postsService.fetchPage", () => {
  it("loads every day the month grid shows", async () => {
    await postsService.fetchPage(
      parsePostFilters({ account: "@dev", status: "idea", q: "git" }, "2026-12"),
    );
    expect(list).toHaveBeenCalledExactlyOnceWith({
      account: "@dev",
      status: "idea",
      q: "git",
      from: "2026-11-30",
      to: "2027-01-03",
    });
  });

  it("shows the latest published posts on the board and tells when there are more", async () => {
    list.mockImplementation(async ({ status, limit }) =>
      status === "published" ? Array.from({ length: limit }, () => buildPost({ status })) : [],
    );
    const page = await postsService.fetchPage(parsePostFilters({ view: "board" }, "2026-12"));

    expect(page.posts).toHaveLength(20);
    expect(page.hasMorePublished).toBe(true);
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ status: "published", descending: true, limit: 21 }),
    );
  });
});
