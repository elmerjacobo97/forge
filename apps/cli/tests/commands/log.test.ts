import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkLog } from "@forge/core";

const mocks = vi.hoisted(() => ({
  createAuthedWorkLogsService: vi.fn(),
  list: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("../../src/supabase.js", () => ({
  createAuthedWorkLogsService: mocks.createAuthedWorkLogsService,
}));

import { runLog } from "../../src/commands/log.js";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";

const sampleLog: WorkLog = {
  id: "wl-1",
  projectId,
  summary: "Weekly architecture sync",
  kind: "meeting",
  durationMinutes: 90,
  participants: ["alice", "bob"],
  notes: "Decided on DB schema.",
  occurredAt: "2026-12-16T15:00:00.000Z",
  createdAt: "2026-12-16T15:05:00.000Z",
  updatedAt: "2026-12-16T15:05:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  process.exitCode = 0;

  mocks.createAuthedWorkLogsService.mockResolvedValue({
    list: mocks.list,
    get: mocks.get,
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
  });
  mocks.list.mockResolvedValue([sampleLog]);
  mocks.get.mockResolvedValue(sampleLog);
  mocks.create.mockResolvedValue(sampleLog);
  mocks.update.mockResolvedValue(sampleLog);
  mocks.delete.mockResolvedValue(undefined);

  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = 0;
});

describe("forge-cli log", () => {
  it("adds a work log parsing duration, normalized participants, project, and occurredAt", async () => {
    await runLog([
      "add",
      "Weekly architecture sync",
      "--kind",
      "meeting",
      "--project",
      projectId,
      "--duration",
      "1h30m",
      "--participants",
      " Alice , bob, alice ",
      "--notes",
      "Decided on DB schema.",
      "--at",
      "2026-12-16T15:00:00.000Z",
      "--json",
    ]);

    expect(mocks.create).toHaveBeenCalledWith({
      summary: "Weekly architecture sync",
      kind: "meeting",
      projectId,
      durationMinutes: 90,
      participants: ["alice", "bob"],
      notes: "Decided on DB schema.",
      occurredAt: "2026-12-16T15:00:00.000Z",
    });
    expect(process.exitCode).toBe(0);
  });

  it("rejects invalid duration and future --at without calling service", async () => {
    await runLog(["add", "--summary", "Test", "--duration", "0m"]);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);

    process.exitCode = 0;
    const future = new Date(Date.now() + 10 * 60_000).toISOString();
    await runLog(["add", "--summary", "Test", "--at", future]);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });

  it("lists work logs with range, kind, project, participant, and search filters", async () => {
    await runLog([
      "list",
      "--from",
      "2026-12-14T00:00:00.000Z",
      "--to",
      "2026-12-20T23:59:59.000Z",
      "--kind",
      "meeting",
      "--project",
      projectId,
      "--participant",
      "alice",
      "--q",
      "sync",
      "--limit",
      "10",
    ]);

    expect(mocks.list).toHaveBeenCalledWith({
      from: "2026-12-14T00:00:00.000Z",
      to: "2026-12-20T23:59:59.000Z",
      kind: "meeting",
      projectId,
      participant: "alice",
      q: "sync",
      limit: 10,
    });
  });

  it("updates work logs with add/remove participants and rejects conflicting participant flags", async () => {
    await runLog([
      "update",
      "wl-1",
      "--add-participants",
      "Carlos",
      "--remove-participants",
      "Alice",
      "--clear-duration",
    ]);

    expect(mocks.update).toHaveBeenCalledWith("wl-1", {
      addParticipants: ["carlos"],
      removeParticipants: ["alice"],
      durationMinutes: null,
    });

    mocks.update.mockClear();
    await runLog([
      "update",
      "wl-1",
      "--participants",
      "alice",
      "--add-participants",
      "bob",
    ]);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });

  it("gets and deletes a work log by id", async () => {
    await runLog(["get", "wl-1", "--json"]);
    expect(mocks.get).toHaveBeenCalledWith("wl-1");

    await runLog(["delete", "wl-1"]);
    expect(mocks.delete).toHaveBeenCalledWith("wl-1");
  });
});
