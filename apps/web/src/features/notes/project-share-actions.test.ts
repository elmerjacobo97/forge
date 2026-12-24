import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  revalidatePath: vi.fn(),
  enableShare: vi.fn(),
  disableShare: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/features/auth/server", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("./services/project-share-service", () => ({
  projectShareService: { enableShare: mocks.enableShare, disableShare: mocks.disableShare },
}));

import { disableProjectShareAction, enableProjectShareAction } from "./project-share-actions";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ id: "user-1" });
});

describe("project share actions", () => {
  it("rejects signed-out users and invalid input without touching the link", async () => {
    await expect(enableProjectShareAction("bad")).resolves.toMatchObject({ ok: false });
    await expect(enableProjectShareAction(projectId, null)).resolves.toMatchObject({ ok: false });
    mocks.getCurrentUser.mockResolvedValue(null);
    await expect(enableProjectShareAction(projectId)).resolves.toMatchObject({ ok: false });
    await expect(disableProjectShareAction(projectId)).resolves.toMatchObject({ ok: false });
    expect(mocks.enableShare).not.toHaveBeenCalled();
    expect(mocks.disableShare).not.toHaveBeenCalled();
  });

  it("changes the link, refreshes the project docs, and reports failures", async () => {
    await expect(enableProjectShareAction(projectId, { regenerate: true })).resolves.toEqual({
      ok: true,
    });
    expect(mocks.enableShare).toHaveBeenCalledWith(projectId, { regenerate: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/dev-board/${projectId}/docs`);

    mocks.disableShare.mockRejectedValue(new Error("Project not found."));
    await expect(disableProjectShareAction(projectId)).resolves.toEqual({
      ok: false,
      message: "Project not found.",
    });
  });
});
