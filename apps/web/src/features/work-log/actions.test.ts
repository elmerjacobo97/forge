import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.hoisted(() => vi.fn());
vi.mock("@/features/auth/server", () => ({ getCurrentUser }));

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

const createWorkLog = vi.hoisted(() => vi.fn());
const updateWorkLog = vi.hoisted(() => vi.fn());
const deleteWorkLog = vi.hoisted(() => vi.fn());
vi.mock("./services/work-log-service", () => ({
  workLogService: {
    createWorkLog,
    updateWorkLog,
    deleteWorkLog,
  },
}));

import { createWorkLogAction, deleteWorkLogAction, updateWorkLogAction } from "./actions";

const workLogId = "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501";
const projectId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ id: "user-1", email: "dev@example.com" });
});

describe("work-log Server Actions", () => {
  it("requires an authenticated user for create, update, and delete", async () => {
    getCurrentUser.mockResolvedValue(null);

    await expect(createWorkLogAction({ summary: "Weekly sync" })).resolves.toEqual({
      ok: false,
      message: "Sign in to use Work Log.",
    });
    await expect(updateWorkLogAction(workLogId, { summary: "Updated" })).resolves.toEqual({
      ok: false,
      message: "Sign in to use Work Log.",
    });
    await expect(deleteWorkLogAction(workLogId)).resolves.toEqual({
      ok: false,
      message: "Sign in to use Work Log.",
    });
    expect(createWorkLog).not.toHaveBeenCalled();
  });

  it("normalizes participants and revalidates /work-log on create", async () => {
    createWorkLog.mockResolvedValue({ id: workLogId });

    const result = await createWorkLogAction({
      summary: "  Architecture sync  ",
      kind: "meeting",
      projectId,
      durationMinutes: 30,
      participants: [" Alice ", "alice", "", "Bob"],
      notes: "Discussed rollout.",
    });

    expect(result).toEqual({ ok: true });
    expect(createWorkLog).toHaveBeenCalledWith(
      expect.objectContaining({
        summary: "Architecture sync",
        kind: "meeting",
        projectId,
        durationMinutes: 30,
        participants: ["alice", "bob"],
        notes: "Discussed rollout.",
      }),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/today");
    expect(revalidatePath).toHaveBeenCalledWith("/work-log");
  });

  it("rejects future occurredAt and out-of-range durationMinutes", async () => {
    const future = new Date(Date.now() + 5 * 60_000).toISOString();

    await expect(
      createWorkLogAction({ summary: "Sync", occurredAt: future }),
    ).resolves.toEqual({
      ok: false,
      message: expect.stringContaining("future"),
    });

    await expect(
      createWorkLogAction({ summary: "Sync", durationMinutes: 1441 }),
    ).resolves.toEqual({
      ok: false,
      message: expect.stringContaining("1440"),
    });
    expect(createWorkLog).not.toHaveBeenCalled();
  });

  it("validates update id, rejects conflicting participants, and deletes validly", async () => {
    await expect(updateWorkLogAction("not-a-uuid", { summary: "Valid" })).resolves.toEqual({
      ok: false,
      message: "Invalid work log id.",
    });

    await expect(
      updateWorkLogAction(workLogId, {
        participants: ["alice"],
        addParticipants: ["bob"],
      }),
    ).resolves.toEqual({
      ok: false,
      message: expect.stringContaining("participants"),
    });

    updateWorkLog.mockResolvedValue({ id: workLogId });
    await expect(
      updateWorkLogAction(workLogId, { summary: "Updated", durationMinutes: 45 }),
    ).resolves.toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalledWith("/today");
    expect(revalidatePath).toHaveBeenCalledWith("/work-log");

    deleteWorkLog.mockResolvedValue(undefined);
    await expect(deleteWorkLogAction(workLogId)).resolves.toEqual({ ok: true });
    expect(deleteWorkLog).toHaveBeenCalledWith(workLogId);
    expect(revalidatePath).toHaveBeenCalledWith("/today");
  });
});
