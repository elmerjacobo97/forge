"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/features/auth/server";
import { workLogCreateSchema, workLogUpdateSchema } from "./schemas/work-log";
import { workLogService } from "./services/work-log-service";

export type WorkLogActionResult = { ok: true } | { ok: false; message: string };

const workLogIdSchema = z.uuid();

function failure(error: unknown, fallback: string): WorkLogActionResult {
  if (error instanceof Error && error.message) return { ok: false, message: error.message };
  return { ok: false, message: fallback };
}

async function isAuthenticated(): Promise<boolean> {
  return (await getCurrentUser()) !== null;
}

export async function createWorkLogAction(input: unknown): Promise<WorkLogActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Work Log." };
  }

  const parsed = workLogCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    await workLogService.createWorkLog(parsed.data);
    revalidatePath("/today");
    revalidatePath("/work-log");
    revalidatePath("/dev-board", "layout");
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to create work log.");
  }
}

export async function updateWorkLogAction(
  workLogId: unknown,
  input: unknown,
): Promise<WorkLogActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Work Log." };
  }

  const parsedId = workLogIdSchema.safeParse(workLogId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid work log id." };
  }

  const parsed = workLogUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    await workLogService.updateWorkLog(parsedId.data, parsed.data);
    revalidatePath("/today");
    revalidatePath("/work-log");
    revalidatePath("/dev-board", "layout");
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to update work log.");
  }
}

export async function deleteWorkLogAction(workLogId: unknown): Promise<WorkLogActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to use Work Log." };
  }

  const parsedId = workLogIdSchema.safeParse(workLogId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid work log id." };
  }

  try {
    await workLogService.deleteWorkLog(parsedId.data);
    revalidatePath("/today");
    revalidatePath("/work-log");
    revalidatePath("/dev-board", "layout");
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to delete work log.");
  }
}
