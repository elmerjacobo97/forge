import "server-only";

import { createProjectsService } from "@forge/core";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ProjectShare } from "../types";

export const projectShareService = {
  async getShare(projectId: string): Promise<ProjectShare> {
    const client = await createSupabaseServerClient();
    const [project, sharedDocs] = await Promise.all([
      createProjectsService({ client }).get(projectId),
      client
        .from("notes")
        .select("id", { count: "exact", head: true })
        .eq("project_id", projectId)
        .not("shared_at", "is", null),
    ]);
    if (sharedDocs.error) {
      throw new Error(sharedDocs.error.message || "Failed to count shared docs.");
    }
    return {
      shareToken: project.shareToken,
      sharedAt: project.sharedAt,
      sharedDocCount: sharedDocs.count ?? 0,
    };
  },

  async enableShare(projectId: string, options: { regenerate?: boolean }): Promise<void> {
    const client = await createSupabaseServerClient();
    await createProjectsService({ client }).enableShare(projectId, options);
  },

  async disableShare(projectId: string): Promise<void> {
    const client = await createSupabaseServerClient();
    await createProjectsService({ client }).disableShare(projectId);
  },
};
