"use server";

import { revalidatePath } from "next/cache";
import { shareTokenSchema } from "@forge/core";
import { z } from "zod";

import { getCurrentUser } from "@/features/auth/server";
import { noteInputSchema } from "./schemas/note-schema";
import { notesService } from "./services/notes-service";
import type { Note } from "./types";

export type NoteActionResult = { ok: true; id?: string } | { ok: false; message: string };

export type NoteUpdateResult =
  | { ok: true; updatedAt: string }
  | { ok: false; message: string; conflict?: { latest: Note | null } };

export type ShareActionResult =
  { ok: true; shareToken: string; sharedAt: string } | { ok: false; message: string };

const uuidSchema = z.uuid();
const optionalProjectIdSchema = z.uuid().nullable().optional();
const optionalVersionSchema = z.iso.datetime({ offset: true }).optional();
const optionalShareTokenSchema = shareTokenSchema.nullable().optional();
const shareOptionsSchema = z
  .object({
    regenerate: z.boolean().optional(),
    commentsEnabled: z.boolean().optional(),
  })
  .optional();

function failure(error: unknown, fallback: string): { ok: false; message: string } {
  if (error instanceof Error && error.message) return { ok: false, message: error.message };
  return { ok: false, message: fallback };
}

async function isAuthenticated(): Promise<boolean> {
  return (await getCurrentUser()) !== null;
}

function revalidateDocPaths(projectId?: string | null, shareToken?: string | null) {
  revalidatePath("/docs");
  if (projectId) {
    revalidatePath(`/dev-board/${projectId}/docs`);
  }
  if (shareToken) {
    revalidatePath(`/s/${shareToken}`);
  }
}

export async function createNoteAction(input: unknown): Promise<NoteActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Docs." };
  }

  const parsed = noteInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const created = await notesService.createNote(parsed.data);
    revalidateDocPaths(created.projectId);
    return { ok: true, id: created.id };
  } catch (error) {
    return failure(error, "Failed to create doc.");
  }
}

export async function updateNoteAction(
  noteId: unknown,
  input: unknown,
  previousProjectId?: unknown,
  expectedUpdatedAt?: unknown,
): Promise<NoteUpdateResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Docs." };
  }

  const parsedId = uuidSchema.safeParse(noteId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid doc id." };
  }

  const parsed = noteInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const parsedVersion = optionalVersionSchema.safeParse(expectedUpdatedAt);
  if (!parsedVersion.success) {
    return { ok: false, message: "Invalid doc version." };
  }

  const parsedPrevProjectId = optionalProjectIdSchema.safeParse(previousProjectId);

  try {
    const updated = await notesService.updateNote(parsedId.data, parsed.data, parsedVersion.data);
    if (!updated) {
      const latest = await notesService.getNote(parsedId.data);
      return {
        ok: false,
        message: latest ? "This doc changed somewhere else." : "This doc no longer exists.",
        conflict: { latest },
      };
    }
    revalidateDocPaths(updated.projectId, updated.shareToken);
    if (
      parsedPrevProjectId.success &&
      parsedPrevProjectId.data &&
      parsedPrevProjectId.data !== updated.projectId
    ) {
      revalidatePath(`/dev-board/${parsedPrevProjectId.data}/docs`);
    }
    return { ok: true, updatedAt: updated.updatedAt };
  } catch (error) {
    return failure(error, "Failed to update doc.");
  }
}

export async function deleteNoteAction(
  noteId: unknown,
  projectId?: unknown,
): Promise<NoteActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Docs." };
  }

  const parsedId = uuidSchema.safeParse(noteId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid doc id." };
  }

  const parsedProjectId = optionalProjectIdSchema.safeParse(projectId);

  try {
    await notesService.deleteNote(parsedId.data);
    revalidateDocPaths(parsedProjectId.success ? parsedProjectId.data : null);
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to delete doc.");
  }
}

export async function enableShareAction(
  noteId: unknown,
  options?: unknown,
): Promise<ShareActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Docs." };
  }

  const parsedId = uuidSchema.safeParse(noteId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid doc id." };
  }

  const parsedOptions = shareOptionsSchema.safeParse(options);
  if (!parsedOptions.success) {
    return { ok: false, message: "Invalid share options." };
  }

  try {
    const updated = await notesService.enableShare(parsedId.data, {
      regenerate: Boolean(parsedOptions.data?.regenerate),
      commentsEnabled: parsedOptions.data?.commentsEnabled,
    });
    if (!updated.shareToken || !updated.sharedAt) {
      return { ok: false, message: "Failed to generate share link." };
    }
    revalidateDocPaths(updated.projectId, updated.shareToken);
    return { ok: true, shareToken: updated.shareToken, sharedAt: updated.sharedAt };
  } catch (error) {
    return failure(error, "Failed to enable sharing.");
  }
}

export async function disableShareAction(noteId: unknown): Promise<NoteActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Docs." };
  }

  const parsedId = uuidSchema.safeParse(noteId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid doc id." };
  }

  try {
    const updated = await notesService.disableShare(parsedId.data);
    revalidateDocPaths(updated.projectId, updated.shareToken);
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to disable sharing.");
  }
}

export async function resolveCommentAction(
  commentId: unknown,
  resolved: boolean,
  projectId?: unknown,
  shareToken?: unknown,
): Promise<NoteActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Docs." };
  }

  const parsedId = uuidSchema.safeParse(commentId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid comment id." };
  }

  const parsedProjectId = optionalProjectIdSchema.safeParse(projectId);
  const parsedShareToken = optionalShareTokenSchema.safeParse(shareToken);

  try {
    await notesService.resolveComment(parsedId.data, Boolean(resolved));
    revalidateDocPaths(
      parsedProjectId.success ? parsedProjectId.data : null,
      parsedShareToken.success ? parsedShareToken.data : null,
    );
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to update comment.");
  }
}

export async function deleteCommentAction(
  commentId: unknown,
  projectId?: unknown,
  shareToken?: unknown,
): Promise<NoteActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Docs." };
  }

  const parsedId = uuidSchema.safeParse(commentId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid comment id." };
  }

  const parsedProjectId = optionalProjectIdSchema.safeParse(projectId);
  const parsedShareToken = optionalShareTokenSchema.safeParse(shareToken);

  try {
    await notesService.deleteComment(parsedId.data);
    revalidateDocPaths(
      parsedProjectId.success ? parsedProjectId.data : null,
      parsedShareToken.success ? parsedShareToken.data : null,
    );
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to delete comment.");
  }
}
