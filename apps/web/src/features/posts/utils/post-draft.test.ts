import { describe, expect, it } from "vitest";

import { getPostChanges, toPostDraft } from "./post-draft";
import { buildPost } from "./test-post";

describe("getPostChanges", () => {
  it("returns nothing when the draft was not edited", () => {
    const post = buildPost({ caption: "Hi", views: 10 });
    expect(getPostChanges(toPostDraft(post), post)).toEqual({});
  });

  it("returns only the edited fields, with the text exactly as written", () => {
    const post = buildPost({ caption: "Old", views: 10, music: "Song" });
    const draft = { ...toPostDraft(post), caption: "Line 1\n\n🔥 #git ", views: "25", music: "" };
    expect(getPostChanges(draft, post)).toEqual({
      caption: "Line 1\n\n🔥 #git ",
      views: 25,
      music: null,
    });
  });

  it("includes preset values that are not saved yet", () => {
    const post = buildPost({ isScheduled: false, status: "idea" });
    const draft = toPostDraft({ ...post, isScheduled: true });
    expect(getPostChanges(draft, post)).toEqual({ isScheduled: true });
  });

  it("returns the filled fields of a new post", () => {
    const draft = toPostDraft({ title: "New", account: "@dev", scheduledOn: "2026-12-28" });
    expect(getPostChanges(draft, null)).toEqual({
      title: "New",
      account: "@dev",
      scheduledOn: "2026-12-28",
    });
  });
});
