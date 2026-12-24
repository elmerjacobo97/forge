import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "@forge/core";

const mocks = vi.hoisted(() => ({
  createAuthedPostsService: vi.fn(),
  list: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("../../src/supabase.js", () => ({
  createAuthedPostsService: mocks.createAuthedPostsService,
}));

import { runPost } from "../../src/commands/post.js";

const samplePost: Post = {
  id: "p-1",
  status: "scheduled",
  title: "ripgrep",
  account: "@elmerjacobo.dev",
  isScheduled: true,
  scheduledOn: "2027-01-17",
  scheduledTime: "12:30",
  format: "video",
  postTitle: null,
  caption: "Line 1\n\n#cli",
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
  notes: "Angle",
  views: null,
  likes: null,
  comments: null,
  shares: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

let stdout: string;
let stderr: string;

beforeEach(() => {
  vi.clearAllMocks();
  process.exitCode = 0;
  stdout = "";
  stderr = "";

  mocks.createAuthedPostsService.mockResolvedValue({
    list: mocks.list,
    get: mocks.get,
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
  });
  mocks.list.mockResolvedValue([samplePost]);
  mocks.get.mockResolvedValue(samplePost);
  mocks.create.mockResolvedValue(samplePost);
  mocks.update.mockResolvedValue(samplePost);
  mocks.delete.mockResolvedValue(undefined);

  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    stdout += String(chunk);
    return true;
  });
  vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
    stderr += String(chunk);
    return true;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = 0;
});

describe("forge-cli post", () => {
  it("creates a scheduled post from flags and shows its Forge link", async () => {
    await runPost([
      "create",
      "--scheduled",
      "ripgrep",
      "--account",
      "@elmerjacobo.dev",
      "--date",
      "2027-01-17",
      "--time",
      "12:30",
      "--views",
      "10",
    ]);

    expect(mocks.create).toHaveBeenCalledWith({
      title: "ripgrep",
      account: "@elmerjacobo.dev",
      isScheduled: true,
      scheduledOn: "2027-01-17",
      scheduledTime: "12:30",
      views: 10,
    });
    expect(stdout).toContain("/posts?month=2027-01&post=p-1");
  });

  it("reads exact texts from a JSON file and lets flags win", async () => {
    const directory = await mkdtemp(join(tmpdir(), "forge-post-"));
    try {
      const path = join(directory, "post.json");
      const caption = "Uses ${TOKEN} and `code` 🧰\n\n#mcp";
      await writeFile(path, JSON.stringify({ title: "MCP", account: "@a", caption }));

      await runPost(["create", "--input", path, "--account", "@b"]);
      expect(mocks.create).toHaveBeenCalledWith({ title: "MCP", account: "@b", caption });

      await writeFile(path, JSON.stringify({ title: "MCP", account: "@a", captoin: "typo" }));
      await runPost(["create", "--input", path]);
      expect(mocks.create).toHaveBeenCalledTimes(1);
      expect(stderr).toContain("captoin");
      expect(process.exitCode).toBe(1);
    } finally {
      await rm(directory, { recursive: true });
    }
  });

  it.each([
    [["create", "x1", "--account", "@a", "--scheduled"], "needs a date"],
    [["create", "x1", "--account", "@a", "--idea", "--scheduled"], "not both"],
    [["create", "x1", "--account", "@a", "--caption"], "--caption requires a value"],
    [["update", "p-1"], "at least one field"],
    [["update", "p-1", "--music", "a", "--clear", "music"], "set and clear music"],
    [["update", "p-1", "--clear", "song"], 'does not know "song"'],
    [["list", "--status", "done"], "Status must be one of"],
    [["list", "--from", "17/01/2027"], "YYYY-MM-DD"],
    [["get"], "Missing post id"],
    [["toString"], "Unknown post command"],
  ])("rejects %j", async (args, message) => {
    await runPost(args);
    expect(stderr).toContain(message);
    expect(process.exitCode).toBe(1);
    expect(mocks.createAuthedPostsService).not.toHaveBeenCalled();
  });

  it("lists summaries with filters and without the long texts", async () => {
    await runPost([
      "list",
      "--status",
      "scheduled",
      "--from",
      "2027-01-01",
      "--latest-first",
      "--json",
    ]);

    expect(mocks.list).toHaveBeenCalledWith({
      status: "scheduled",
      from: "2027-01-01",
      descending: true,
    });
    const [summary] = JSON.parse(stdout);
    expect(summary).toMatchObject({ id: "p-1", status: "scheduled" });
    expect(summary).not.toHaveProperty("caption");
  });

  it("gets every text of a post", async () => {
    await runPost(["get", "p-1"]);
    expect(stdout).toContain("caption:\nLine 1\n\n#cli");
    expect(stdout).toContain("notes:\nAngle");
  });

  it("updates, clears, and deletes", async () => {
    await runPost(["update", "p-1", "--idea", "--clear", "music,time"]);
    expect(mocks.update).toHaveBeenCalledWith("p-1", {
      isScheduled: false,
      music: null,
      scheduledTime: null,
    });

    await runPost(["delete", "p-1", "--json"]);
    expect(mocks.delete).toHaveBeenCalledWith("p-1");
  });
});
