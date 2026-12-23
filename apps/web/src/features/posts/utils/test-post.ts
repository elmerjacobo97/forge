import type { Post } from "../types";

/** Builds a complete post for tests. */
export function buildPost(overrides: Partial<Post> = {}): Post {
  return {
    id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
    title: "Git commands",
    account: "@dev",
    status: "scheduled",
    isScheduled: true,
    scheduledOn: "2026-12-28",
    scheduledTime: "12:30",
    format: "carousel",
    postTitle: null,
    caption: null,
    pinnedComment: null,
    assetPath: null,
    music: null,
    keyword: null,
    context: null,
    sourceUrl: null,
    pillar: null,
    category: null,
    goal: null,
    blogStatus: "none",
    notes: null,
    views: null,
    likes: null,
    comments: null,
    shares: null,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}
