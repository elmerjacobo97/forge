import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Project } from "@forge/core";

const mocks = vi.hoisted(() => ({ enableShare: vi.fn(), disableShare: vi.fn() }));

vi.mock("../../src/supabase.js", () => ({
  createAuthedProjectsService: async () => mocks,
}));

import { runProject } from "../../src/commands/project.js";

const sharedProject: Project = {
  id: "p1",
  name: "Events",
  description: "",
  shareToken: "a".repeat(48),
  sharedAt: "2026-12-17T12:00:00.000Z",
  createdAt: "2026-12-01T00:00:00.000Z",
};

let written: string;

beforeEach(() => {
  vi.clearAllMocks();
  written = "";
  mocks.enableShare.mockResolvedValue(sharedProject);
  mocks.disableShare.mockResolvedValue({ ...sharedProject, sharedAt: null });
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    written += String(chunk);
    return true;
  });
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = 0;
});

describe("forge-cli project share", () => {
  it("prints the project link when enabled, with the flag before or after the id", async () => {
    await runProject(["share", "p1", "--enable"]);
    expect(mocks.enableShare).toHaveBeenCalledWith("p1", { regenerate: false });
    expect(written).toContain(`/s/p/${sharedProject.shareToken}`);

    await runProject(["share", "--regenerate", "p1"]);
    expect(mocks.enableShare).toHaveBeenLastCalledWith("p1", { regenerate: true });
  });

  it("hides the link when disabled", async () => {
    await runProject(["share", "p1", "--disable"]);
    expect(mocks.disableShare).toHaveBeenCalledWith("p1");
    expect(written).not.toContain("/s/p/");
  });

  it("rejects contradictory or missing flags", async () => {
    for (const flags of [["--enable", "--disable"], ["--disable", "--regenerate"], []]) {
      process.exitCode = 0;
      await runProject(["share", "p1", ...flags]);
      expect(process.exitCode).toBe(1);
    }
    expect(mocks.enableShare).not.toHaveBeenCalled();
    expect(mocks.disableShare).not.toHaveBeenCalled();
  });
});
