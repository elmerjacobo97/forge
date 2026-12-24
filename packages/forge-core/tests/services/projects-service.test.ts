import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createProjectsService } from "../../src/projects-service.js";
import { createTableClient } from "../helpers/table-client.js";

const row = {
  id: "p1",
  name: "Events",
  description: "",
  share_token: null as string | null,
  shared_at: null as string | null,
  created_at: "2026-12-01T00:00:00.000Z",
};

function createSharedService(data: unknown) {
  const rpc = vi.fn().mockResolvedValue({ data, error: null });
  const service = createProjectsService({ client: { rpc } as unknown as SupabaseClient });
  return { service, rpc };
}

describe("projectsService sharing", () => {
  it("creates a link, keeps it after turning it off and on, and replaces it on request", async () => {
    const { client } = createTableClient({ dev_board_projects: [row] });
    const service = createProjectsService({ client });

    const { shareToken } = await service.enableShare("p1");
    expect(shareToken).toMatch(/^[0-9a-f]{48}$/);

    const disabled = await service.disableShare("p1");
    expect(disabled).toMatchObject({ shareToken, sharedAt: null });

    const enabledAgain = await service.enableShare("p1");
    expect(enabledAgain.shareToken).toBe(shareToken);
    expect(enabledAgain.sharedAt).not.toBeNull();

    const regenerated = await service.enableShare("p1", { regenerate: true });
    expect(regenerated.shareToken).not.toBe(shareToken);
  });

  it("loads the shared docs in natural title order", async () => {
    const doc = (title: string) => ({
      shareToken: "a".repeat(48),
      title,
      kind: "spec",
      status: "in_review",
      updatedAt: "2026-12-20T00:00:00.000Z",
    });
    const { service, rpc } = createSharedService({
      name: "Events",
      docs: [doc("S3-17 Catalog"), doc("S3-2 Sales")],
    });

    const shared = await service.getSharedProject("b".repeat(48));

    expect(rpc).toHaveBeenCalledWith("get_shared_project", { p_token: "b".repeat(48) });
    expect(shared?.name).toBe("Events");
    expect(shared?.docs.map((item) => item.title)).toEqual(["S3-2 Sales", "S3-17 Catalog"]);
  });

  it("returns null when the link is off or unknown", async () => {
    const { service } = createSharedService(null);
    await expect(service.getSharedProject("b".repeat(48))).resolves.toBeNull();
  });
});
