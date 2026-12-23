import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());
const service = vi.hoisted(() => ({
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
}));
vi.mock("@/features/auth/server", () => ({ getCurrentUser }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("./services/posts-service", () => ({ postsService: service }));

import { createPostAction, deletePostAction, updatePostAction } from "./actions";
import { buildPost } from "./utils/test-post";

const post = buildPost();

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ id: "user-1" });
});

describe("post Server Actions", () => {
  it("requires a signed-in user", async () => {
    getCurrentUser.mockResolvedValue(null);
    const signedOut = { ok: false, message: "Sign in to use Posts." };

    await expect(createPostAction({ title: "New", account: "@dev" })).resolves.toEqual(signedOut);
    await expect(updatePostAction(post.id, { title: "New" })).resolves.toEqual(signedOut);
    await expect(deletePostAction(post.id)).resolves.toEqual(signedOut);
    expect(service.createPost).not.toHaveBeenCalled();
  });

  it("saves a caption exactly and refreshes the page", async () => {
    service.updatePost.mockResolvedValue(post);
    const caption = "Line 1\n\n🔥 #git ";

    await expect(updatePostAction(post.id, { caption })).resolves.toEqual({ ok: true, post });
    expect(service.updatePost).toHaveBeenCalledWith(post.id, { caption });
    expect(revalidatePath).toHaveBeenCalledWith("/posts");
  });

  it("rejects invalid input with a readable message", async () => {
    await expect(
      createPostAction({ title: "New", account: "@dev", isScheduled: true }),
    ).resolves.toEqual({ ok: false, message: "A scheduled post needs a date." });
    await expect(updatePostAction("nope", { title: "New" })).resolves.toEqual({
      ok: false,
      message: "Invalid post id.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("returns the service error", async () => {
    service.deletePost.mockRejectedValue(new Error("Post not found."));
    await expect(deletePostAction(post.id)).resolves.toEqual({
      ok: false,
      message: "Post not found.",
    });
  });
});
