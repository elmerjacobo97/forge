// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.hoisted(() => vi.fn());
const linkedId = vi.hoisted(() => ({ value: null as string | null }));
const updatePostAction = vi.hoisted(() => vi.fn());
const createPostAction = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/posts",
  useRouter: () => ({ push, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(linkedId.value ? { post: linkedId.value } : {}),
}));
vi.mock("./actions", () => ({ updatePostAction, createPostAction, deletePostAction: vi.fn() }));
vi.mock("./components/posts-realtime-refresh", () => ({ PostsRealtimeRefresh: () => null }));
vi.mock("sonner", () => ({ toast }));

import { Posts } from "./posts";
import { parsePostFilters } from "./schemas/post-filters";
import type { Post } from "./types";
import { buildPost } from "./utils/test-post";

const writeText = vi.fn();
const idea = buildPost({ status: "idea", isScheduled: false });

function renderPosts(
  posts: Post[],
  {
    params = {},
    linkedPost = null,
  }: { params?: Record<string, string>; linkedPost?: Post | null } = {},
) {
  render(
    <Posts
      userId="user-1"
      posts={posts}
      hasMorePublished={false}
      linkedPost={linkedPost}
      accounts={["@dev", "@other"]}
      filters={parsePostFilters(params, "2026-12")}
      today="2026-12-23"
    />,
  );
}

async function chooseMenuItem(name: string) {
  fireEvent.click(screen.getByRole("button", { name: "Post actions" }));
  fireEvent.click(await screen.findByRole("menuitem", { name }));
}

beforeEach(() => {
  vi.clearAllMocks();
  linkedId.value = null;
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  // jsdom has no Web Animations API, which the scroll area reads.
  Element.prototype.getAnimations = () => [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(cleanup);

describe("Posts", () => {
  it("shows a post on its day and opens it", async () => {
    renderPosts([buildPost()]);

    const day = screen.getByRole("group", { name: "Mon, Dec 28" });
    fireEvent.click(within(day).getByRole("button", { name: /Git commands/ }));

    expect(await screen.findByRole("dialog", { name: "Git commands" })).toBeTruthy();
  });

  it("copies the description exactly as it was written", async () => {
    const caption = "Line 1\n\n🔥 #git ";
    const post = buildPost({ caption });
    linkedId.value = post.id;
    renderPosts([], { linkedPost: post });

    fireEvent.click(await screen.findByRole("button", { name: "Copy description" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Description copied."));
    expect(writeText).toHaveBeenCalledWith(caption);
  });

  it("copies the link that agents and skills use to find the post", async () => {
    const post = buildPost({ scheduledOn: "2027-01-17" });
    linkedId.value = post.id;
    renderPosts([], { linkedPost: post });

    fireEvent.click(await screen.findByRole("button", { name: "Copy link" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Link copied."));
    expect(writeText).toHaveBeenCalledWith(
      `https://forge.elmerjacobo.dev/posts?month=2027-01&post=${post.id}`,
    );
  });

  it("does not say it copied when the browser refuses", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    const post = buildPost({ caption: "Text" });
    linkedId.value = post.id;
    renderPosts([], { linkedPost: post });

    fireEvent.click(await screen.findByRole("button", { name: "Copy description" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("keeps the account filter when the view changes", () => {
    renderPosts([], { params: { account: "@dev" } });
    fireEvent.click(screen.getByRole("tab", { name: "Board" }));

    expect(push).toHaveBeenCalledWith("/posts?view=board&account=%40dev", { scroll: false });
  });

  it("schedules an idea from the board and offers to undo it", async () => {
    updatePostAction.mockResolvedValue({ ok: true, post: buildPost() });
    renderPosts([idea], { params: { view: "board" } });

    await chooseMenuItem("Move to Scheduled");

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Post moved to Scheduled.", expect.anything()),
    );
    expect(updatePostAction).toHaveBeenCalledWith(idea.id, { isScheduled: true });

    await act(async () => toast.success.mock.calls[0][1].action.onClick());
    expect(updatePostAction).toHaveBeenLastCalledWith(idea.id, { isScheduled: false });
  });

  it("asks for a date before scheduling an idea that has none", async () => {
    renderPosts([{ ...idea, scheduledOn: null, scheduledTime: null }], {
      params: { view: "board" },
    });

    await chooseMenuItem("Move to Scheduled");

    const dialog = await screen.findByRole("dialog", { name: "Edit post" });
    expect(within(dialog).getByLabelText<HTMLInputElement>("Date").required).toBe(true);
    expect(updatePostAction).not.toHaveBeenCalled();
  });

  it("does not let a published post move", async () => {
    renderPosts([buildPost({ status: "published" })], { params: { view: "board" } });

    expect(screen.queryByRole("button", { name: "Drag" })).toBeNull();
    expect(screen.getByRole("button", { name: "Git commands" }).className).not.toContain(
      "cursor-grab",
    );
    fireEvent.click(screen.getByRole("button", { name: "Post actions" }));
    await screen.findByRole("menuitem", { name: "Edit" });
    expect(screen.queryByRole("menuitem", { name: /Move to/ })).toBeNull();
  });

  it("drags movable board cards from the full card without a grip handle and isolates the menu", async () => {
    renderPosts([idea], { params: { view: "board" } });

    expect(screen.queryByRole("button", { name: "Drag" })).toBeNull();
    const titleButton = screen.getByRole("button", { name: idea.title });
    expect(titleButton.className).toContain("cursor-grab");

    fireEvent.click(screen.getByRole("button", { name: "Post actions" }));
    expect(screen.queryByRole("dialog", { name: idea.title })).toBeNull();

    fireEvent.click(titleButton);
    expect(await screen.findByRole("dialog", { name: idea.title })).toBeTruthy();
  });

  it("creates a post on the clicked day with the first account", async () => {
    createPostAction.mockResolvedValue({ ok: true, post: buildPost() });
    renderPosts([]);

    fireEvent.click(screen.getByRole("button", { name: "New post on Tue, Dec 29" }));
    fireEvent.change(await screen.findByLabelText("Topic"), { target: { value: "New topic" } });
    fireEvent.click(screen.getByRole("button", { name: "Create post" }));

    await waitFor(() =>
      expect(createPostAction).toHaveBeenCalledWith({
        title: "New topic",
        account: "@dev",
        scheduledOn: "2026-12-29",
      }),
    );
  });
});
