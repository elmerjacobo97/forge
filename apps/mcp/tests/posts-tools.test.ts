import { describe, expect, it } from "vitest";
import { z } from "zod";
import { postForgeUrl } from "@forge/core";
import {
  createPostInput,
  listPostsInput,
  postIdInput,
  updatePostInput,
} from "../src/tool-schemas.js";
import { createToolHandlers } from "../src/tools.js";
import { asForgeServices, createMockServices, post } from "./helpers/mock-services.js";

const account = "@elmerjacobo.dev";

describe("post inputs", () => {
  it("requires a date to schedule and rejects unknown fields", () => {
    expect(createPostInput.safeParse({ title: "ripgrep", account }).success).toBe(true);
    expect(
      createPostInput.safeParse({ title: "ripgrep", account, isScheduled: true }).success,
    ).toBe(false);
    expect(
      createPostInput.safeParse({ title: "ripgrep", account, status: "published" }).success,
    ).toBe(false);
  });

  it("needs a change on update and accepts null to clear", () => {
    expect(updatePostInput.safeParse({ postId: "p-1" }).success).toBe(false);
    expect(updatePostInput.safeParse({ postId: "p-1", music: null }).success).toBe(true);
  });

  it("validates list filters", () => {
    expect(listPostsInput.safeParse({ status: "idea", from: "2027-01-01" }).success).toBe(true);
    expect(listPostsInput.safeParse({ from: "01/01/2027" }).success).toBe(false);
    expect(listPostsInput.safeParse({ offset: 5 }).success).toBe(false);
  });

  it("can be published as JSON Schema for MCP clients", () => {
    for (const schema of [
      listPostsInput,
      z.object(postIdInput),
      createPostInput,
      updatePostInput,
    ]) {
      expect(z.toJSONSchema(schema, { io: "input" })).toMatchObject({ type: "object" });
    }
  });
});

describe("post handlers", () => {
  it("lists summaries without the long texts", async () => {
    const services = createMockServices();
    services.posts.list.mockResolvedValue([post("p-1", { notes: "long" })]);
    const handlers = createToolHandlers(asForgeServices(services));

    const [summary] = await handlers.listPosts({ status: "scheduled" });
    expect(services.posts.list).toHaveBeenCalledWith({ status: "scheduled" });
    expect(summary).toMatchObject({ id: "p-1", status: "scheduled", scheduledOn: "2027-01-17" });
    expect(summary).not.toHaveProperty("caption");
    expect(summary).not.toHaveProperty("notes");
  });

  it("gets, creates, updates, and deletes through the posts service", async () => {
    const services = createMockServices();
    const entry = post("p-1");
    const entryWithUrl = { ...entry, forgeUrl: postForgeUrl(entry) };
    services.posts.get.mockResolvedValue(entry);
    services.posts.create.mockResolvedValue(entry);
    services.posts.update.mockResolvedValue(entry);
    services.posts.delete.mockResolvedValue(undefined);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.getPost({ postId: "p-1" })).resolves.toEqual(entryWithUrl);
    await expect(handlers.createPost({ title: "ripgrep", account })).resolves.toEqual(entryWithUrl);
    await expect(handlers.updatePost({ postId: "p-1", music: null })).resolves.toEqual(
      entryWithUrl,
    );
    expect(services.posts.update).toHaveBeenCalledWith("p-1", { music: null });
    await expect(handlers.deletePost({ postId: "p-1" })).resolves.toEqual({ id: "p-1" });
  });
});
