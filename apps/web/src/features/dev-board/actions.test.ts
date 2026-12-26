import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.hoisted(() => vi.fn());
vi.mock("@/features/auth/server", () => ({ getCurrentUser }));

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

const createComment = vi.hoisted(() => vi.fn());
const createTicket = vi.hoisted(() => vi.fn());
const updateTicket = vi.hoisted(() => vi.fn());
const moveTicket = vi.hoisted(() => vi.fn());
const deleteTicket = vi.hoisted(() => vi.fn());
const adjustTicketTime = vi.hoisted(() => vi.fn());
const lastTimeEntry = vi.hoisted(() => vi.fn());
const listTimeEntries = vi.hoisted(() => vi.fn());
const createProject = vi.hoisted(() => vi.fn());
const updateProject = vi.hoisted(() => vi.fn());
const deleteProject = vi.hoisted(() => vi.fn());
vi.mock("./services/dev-board-service", () => ({
  devBoardService: {
    createComment,
    createTicket,
    updateTicket,
    moveTicket,
    deleteTicket,
    adjustTicketTime,
    lastTimeEntry,
    listTimeEntries,
  },
}));
vi.mock("./services/projects-service", () => ({
  projectsService: { createProject, updateProject, deleteProject },
}));

import {
  adjustTicketTimeAction,
  createProjectAction,
  createTicketAction,
  createTicketCommentAction,
  deleteProjectAction,
  deleteTicketAction,
  getLastTimeEntryAction,
  getTimeEntriesAction,
  moveTicketAction,
  updateProjectAction,
  updateTicketAction,
} from "./actions";
import type { Ticket } from "./types/board";

const ticketId = "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501";
const comment = {
  id: "comment-1",
  ticketId,
  author: "user" as const,
  body: "Handoff notes",
  createdAt: "2026-09-02T00:00:00.000Z",
};

beforeEach(() => vi.clearAllMocks());

const projectId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

describe("project actions", () => {
  it("requires a session before creating or updating a project", async () => {
    getCurrentUser.mockResolvedValue(null);

    await expect(
      createProjectAction({ name: "Forge", description: "", status: "planned" }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      updateProjectAction(projectId, { name: "Forge", description: "", status: "planned" }),
    ).resolves.toMatchObject({ ok: false });
    expect(createProject).not.toHaveBeenCalled();
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("rejects invalid states at the action boundary", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });

    await expect(
      createProjectAction({ name: "Forge", description: "", status: "unknown" }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      updateProjectAction(projectId, { name: "Forge", description: "", status: "unknown" }),
    ).resolves.toMatchObject({ ok: false });
    expect(createProject).not.toHaveBeenCalled();
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("forwards valid status values to project persistence", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    const project = {
      id: projectId,
      name: "Forge",
      description: "Dev tools",
      status: "in_progress",
      createdAt: "2026-09-23T00:00:00.000Z",
    };
    createProject.mockResolvedValue(project);
    updateProject.mockResolvedValue(project);

    const input = { name: "Forge", description: "Dev tools", status: "in_progress" };
    await expect(createProjectAction(input)).resolves.toEqual({ ok: true, data: project });
    await expect(updateProjectAction(projectId, input)).resolves.toEqual({
      ok: true,
      data: project,
    });
    expect(createProject).toHaveBeenCalledWith(input);
    expect(updateProject).toHaveBeenCalledWith(projectId, input);
    expect(revalidatePath).toHaveBeenCalledWith("/dev-board", "layout");
    expect(revalidatePath).toHaveBeenCalledWith("/today");
  });

  it("revalidates /today when deleting a project or ticket", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    deleteProject.mockResolvedValue(undefined);
    deleteTicket.mockResolvedValue(undefined);

    await expect(deleteProjectAction(projectId)).resolves.toEqual({ ok: true });
    expect(deleteProject).toHaveBeenCalledWith(projectId);
    expect(revalidatePath).toHaveBeenCalledWith("/today");

    revalidatePath.mockClear();
    await expect(deleteTicketAction(ticketId)).resolves.toEqual({ ok: true });
    expect(deleteTicket).toHaveBeenCalledWith(ticketId);
    expect(revalidatePath).toHaveBeenCalledWith("/today");
  });
});

describe("createTicketCommentAction", () => {
  it("requires a session", async () => {
    getCurrentUser.mockResolvedValue(null);

    await expect(createTicketCommentAction(ticketId, "Hi")).resolves.toEqual({
      ok: false,
      message: "You must be signed in to comment.",
    });
    expect(createComment).not.toHaveBeenCalled();
  });

  it("rejects invalid ticket ids and bodies", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });

    await expect(createTicketCommentAction("nope", "Hi")).resolves.toEqual({
      ok: false,
      message: "Invalid ticket.",
    });
    await expect(createTicketCommentAction(ticketId, "   ")).resolves.toEqual({
      ok: false,
      message: "Comment is required",
    });
    expect(createComment).not.toHaveBeenCalled();
  });

  it("creates the comment with the trimmed body", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    createComment.mockResolvedValue(comment);

    await expect(createTicketCommentAction(ticketId, "  Handoff notes  ")).resolves.toEqual({
      ok: true,
      data: comment,
    });
    expect(createComment).toHaveBeenCalledWith(ticketId, "Handoff notes");
    expect(revalidatePath).toHaveBeenCalledWith("/today");
  });

  it("surfaces service failures", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    createComment.mockRejectedValue(new Error("boom"));

    await expect(createTicketCommentAction(ticketId, "Hi")).resolves.toEqual({
      ok: false,
      message: "boom",
    });
  });
});

const adjustedTicket: Ticket = {
  id: ticketId,
  projectId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  title: "Ship CLI tickets",
  description: "",
  column: "in_progress",
  position: 0,
  priority: "med",
  createdAt: "2026-09-01T00:00:00.000Z",
  timerStartedAt: null,
  totalElapsedMs: 3_600_000,
  isPaused: true,
  lastMovedAt: "2026-09-12T20:00:00.000Z",
  branch: null,
  prUrl: null,
  responsibleName: null,
  startDate: null,
  dueDate: null,
  complexity: null,
};

describe("ticket planning actions", () => {
  const input = {
    projectId,
    title: "Ship CLI tickets",
    description: "",
    priority: "med",
    branch: "",
    prUrl: "",
    responsibleName: "",
    startDate: "2026-09-10T00:00:00.000Z",
    dueDate: "2026-09-20T00:00:00.000Z",
    complexity: "high",
  };

  it("forwards planning fields through create and update actions", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    createTicket.mockResolvedValue(adjustedTicket);
    updateTicket.mockResolvedValue(adjustedTicket);

    await expect(createTicketAction(input)).resolves.toEqual({ ok: true, data: adjustedTicket });
    expect(createTicket).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId,
        startDate: input.startDate,
        dueDate: input.dueDate,
        complexity: "high",
      }),
    );

    const updateInput = {
      ...adjustedTicket,
      column: "todo",
      startDate: input.startDate,
      dueDate: input.dueDate,
      complexity: "high",
    };
    await expect(updateTicketAction(updateInput)).resolves.toEqual({
      ok: true,
      data: adjustedTicket,
    });
    expect(updateTicket).toHaveBeenCalledWith(
      expect.objectContaining({
        startDate: input.startDate,
        dueDate: input.dueDate,
        complexity: "high",
      }),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/today");
  });

  it("rejects invalid planning date order before persistence", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });

    await expect(
      createTicketAction({
        ...input,
        startDate: "2026-09-20T00:00:00.000Z",
        dueDate: "2026-09-10T00:00:00.000Z",
      }),
    ).resolves.toMatchObject({ ok: false });
    expect(createTicket).not.toHaveBeenCalled();
  });
});

describe("moveTicketAction", () => {
  const neighborId = "11111111-2222-4333-8444-555555555555";

  it("requires a session", async () => {
    getCurrentUser.mockResolvedValue(null);

    await expect(moveTicketAction({ ticketId, column: "validation" })).resolves.toEqual({
      ok: false,
      message: "You must be signed in to move tickets.",
    });
    expect(moveTicket).not.toHaveBeenCalled();
  });

  it("rejects invalid ids, columns, and self-neighbor moves", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });

    await expect(
      moveTicketAction({ ticketId: "bad", column: "validation" }),
    ).resolves.toMatchObject({ ok: false });
    await expect(moveTicketAction({ ticketId, column: "invalid" })).resolves.toMatchObject({
      ok: false,
    });
    await expect(
      moveTicketAction({ ticketId, column: "validation", aboveTicketId: ticketId }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      moveTicketAction({ ticketId, column: "validation", belowTicketId: ticketId }),
    ).resolves.toMatchObject({ ok: false });
    expect(moveTicket).not.toHaveBeenCalled();
  });

  it("forwards valid move payloads and revalidates /today", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    moveTicket.mockResolvedValue(adjustedTicket);

    await expect(
      moveTicketAction({
        ticketId,
        column: "validation",
        aboveTicketId: null,
        belowTicketId: neighborId,
      }),
    ).resolves.toEqual({ ok: true, data: adjustedTicket });
    expect(moveTicket).toHaveBeenCalledWith({
      ticketId,
      column: "validation",
      aboveTicketId: null,
      belowTicketId: neighborId,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/today");
  });

  it("surfaces service failures", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    moveTicket.mockRejectedValue(new Error("boom"));

    await expect(moveTicketAction({ ticketId, column: "validation" })).resolves.toEqual({
      ok: false,
      message: "boom",
    });
  });
});

describe("adjustTicketTimeAction", () => {
  it("requires a session", async () => {
    getCurrentUser.mockResolvedValue(null);

    await expect(adjustTicketTimeAction({ ticketId, action: "delete_last" })).resolves.toEqual({
      ok: false,
      message: "You must be signed in to adjust ticket time.",
    });
    expect(adjustTicketTime).not.toHaveBeenCalled();
  });

  it("rejects invalid payloads", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });

    await expect(
      adjustTicketTimeAction({ ticketId: "nope", action: "delete_last" }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      adjustTicketTimeAction({ ticketId, action: "set_last_duration", durationMs: -1 }),
    ).resolves.toMatchObject({ ok: false });
    await expect(adjustTicketTimeAction({ ticketId, action: "unknown" })).resolves.toMatchObject({
      ok: false,
    });
    expect(adjustTicketTime).not.toHaveBeenCalled();
  });

  it("forwards the parsed payload and returns the updated ticket", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    adjustTicketTime.mockResolvedValue(adjustedTicket);

    await expect(
      adjustTicketTimeAction({ ticketId, action: "set_last_duration", durationMs: 3_600_000 }),
    ).resolves.toEqual({ ok: true, data: adjustedTicket });
    expect(adjustTicketTime).toHaveBeenCalledWith({
      ticketId,
      action: "set_last_duration",
      durationMs: 3_600_000,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/today");
  });

  it("surfaces service failures", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    adjustTicketTime.mockRejectedValue(new Error("boom"));

    await expect(adjustTicketTimeAction({ ticketId, action: "delete_last" })).resolves.toEqual({
      ok: false,
      message: "boom",
    });
  });

  it("validates and forwards add_entry, update_entry, and delete_entry", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    adjustTicketTime.mockResolvedValue(adjustedTicket);
    const entryId = "11111111-2222-4333-8444-555555555555";

    await expect(
      adjustTicketTimeAction({ ticketId, action: "add_entry", durationMs: 0 }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      adjustTicketTimeAction({
        ticketId,
        action: "add_entry",
        durationMs: 60_000,
        endedAt: "2099-12-31T23:59:59.000Z",
      }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      adjustTicketTimeAction({
        ticketId,
        action: "update_entry",
        entryId: "not-a-uuid",
        durationMs: 60_000,
      }),
    ).resolves.toMatchObject({ ok: false });
    expect(adjustTicketTime).not.toHaveBeenCalled();

    await expect(
      adjustTicketTimeAction({
        ticketId,
        action: "add_entry",
        durationMs: 2_700_000,
        endedAt: "2026-12-13T23:59:59.000Z",
      }),
    ).resolves.toEqual({ ok: true, data: adjustedTicket });
    await expect(
      adjustTicketTimeAction({
        ticketId,
        action: "update_entry",
        entryId,
        durationMs: 5_400_000,
      }),
    ).resolves.toEqual({ ok: true, data: adjustedTicket });
    await expect(
      adjustTicketTimeAction({
        ticketId,
        action: "delete_entry",
        entryId,
      }),
    ).resolves.toEqual({ ok: true, data: adjustedTicket });

    expect(adjustTicketTime).toHaveBeenNthCalledWith(1, {
      ticketId,
      action: "add_entry",
      durationMs: 2_700_000,
      endedAt: "2026-12-13T23:59:59.000Z",
    });
    expect(adjustTicketTime).toHaveBeenNthCalledWith(2, {
      ticketId,
      action: "update_entry",
      entryId,
      durationMs: 5_400_000,
    });
    expect(adjustTicketTime).toHaveBeenNthCalledWith(3, {
      ticketId,
      action: "delete_entry",
      entryId,
    });
  });
});

describe("getTimeEntriesAction", () => {
  it("requires a session and valid ticket id", async () => {
    getCurrentUser.mockResolvedValue(null);
    await expect(getTimeEntriesAction(ticketId)).resolves.toEqual({
      ok: false,
      message: "You must be signed in to load ticket time.",
    });

    getCurrentUser.mockResolvedValue({ id: "user-1" });
    await expect(getTimeEntriesAction("nope")).resolves.toEqual({
      ok: false,
      message: "Invalid ticket.",
    });
    expect(listTimeEntries).not.toHaveBeenCalled();
  });

  it("returns all entries and surfaces failures", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    const entries = [
      {
        id: "entry-2",
        ticketId,
        startedAt: "2026-12-14T10:00:00.000Z",
        endedAt: "2026-12-14T10:45:00.000Z",
        durationMs: 2_700_000,
      },
    ];
    listTimeEntries.mockResolvedValueOnce(entries);

    await expect(getTimeEntriesAction(ticketId)).resolves.toEqual({ ok: true, data: entries });
    expect(listTimeEntries).toHaveBeenCalledWith(ticketId);

    listTimeEntries.mockRejectedValueOnce(new Error("boom"));
    await expect(getTimeEntriesAction(ticketId)).resolves.toEqual({
      ok: false,
      message: "boom",
    });
  });
});

describe("getLastTimeEntryAction", () => {
  it("requires a session", async () => {
    getCurrentUser.mockResolvedValue(null);

    await expect(getLastTimeEntryAction(ticketId)).resolves.toEqual({
      ok: false,
      message: "You must be signed in to load ticket time.",
    });
    expect(lastTimeEntry).not.toHaveBeenCalled();
  });

  it("rejects invalid ticket ids", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });

    await expect(getLastTimeEntryAction("nope")).resolves.toEqual({
      ok: false,
      message: "Invalid ticket.",
    });
    expect(lastTimeEntry).not.toHaveBeenCalled();
  });

  it("returns the last entry", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    const entry = {
      id: "entry-1",
      ticketId,
      startedAt: "2026-09-12T10:00:00.000Z",
      endedAt: "2026-09-12T11:00:00.000Z",
      durationMs: 3_600_000,
    };
    lastTimeEntry.mockResolvedValue(entry);

    await expect(getLastTimeEntryAction(ticketId)).resolves.toEqual({ ok: true, data: entry });
    expect(lastTimeEntry).toHaveBeenCalledWith(ticketId);
  });

  it("surfaces service failures", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-1" });
    lastTimeEntry.mockRejectedValue(new Error("boom"));

    await expect(getLastTimeEntryAction(ticketId)).resolves.toEqual({
      ok: false,
      message: "boom",
    });
  });
});
