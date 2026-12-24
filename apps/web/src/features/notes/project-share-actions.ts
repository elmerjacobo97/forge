"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/features/auth/server";
import { projectShareService } from "./services/project-share-service";

export type ProjectShareActionResult = { ok: true } | { ok: false; message: string };

const projectIdSchema = z.uuid();
const shareOptionsSchema = z.object({ regenerate: z.boolean().optional() }).optional();

async function changeProjectShare(
  projectId: unknown,
  change: (projectId: string) => Promise<void>,
): Promise<ProjectShareActionResult> {
  if ((await getCurrentUser()) === null) {
    return { ok: false, message: "Sign in to share a project." };
  }

  const parsedId = projectIdSchema.safeParse(projectId);
  if (!parsedId.success) return { ok: false, message: "Invalid project id." };

  try {
    await change(parsedId.data);
  } catch (error) {
    const message = error instanceof Error && error.message;
    return { ok: false, message: message || "Failed to update the project link." };
  }
  revalidatePath(`/dev-board/${parsedId.data}/docs`);
  return { ok: true };
}

export async function enableProjectShareAction(
  projectId: unknown,
  options?: unknown,
): Promise<ProjectShareActionResult> {
  const parsedOptions = shareOptionsSchema.safeParse(options);
  if (!parsedOptions.success) return { ok: false, message: "Invalid share options." };

  return changeProjectShare(projectId, (id) =>
    projectShareService.enableShare(id, { regenerate: Boolean(parsedOptions.data?.regenerate) }),
  );
}

export async function disableProjectShareAction(
  projectId: unknown,
): Promise<ProjectShareActionResult> {
  return changeProjectShare(projectId, (id) => projectShareService.disableShare(id));
}
