"use server";

import { revalidatePath } from "next/cache";
import { parseJournalEntryCreateInput, parseJournalEntryUpdateInput } from "@forge/core";
import { z } from "zod";

import { getCurrentUser } from "@/features/auth/server";
import { journalService } from "./services/journal-service";

export type JournalActionResult = { ok: true } | { ok: false; message: string };

const entryIdSchema = z.uuid();

function failure(error: unknown, fallback: string): JournalActionResult {
  if (error instanceof Error && error.message) return { ok: false, message: error.message };
  return { ok: false, message: fallback };
}

async function isAuthenticated(): Promise<boolean> {
  return (await getCurrentUser()) !== null;
}

export async function createJournalEntryAction(input: unknown): Promise<JournalActionResult> {
  if (!(await isAuthenticated())) return { ok: false, message: "Sign in to use Journal." };

  const parsed = parseJournalEntryCreateInput(input);
  if ("error" in parsed) return { ok: false, message: parsed.error };

  try {
    await journalService.createEntry(parsed);
    revalidatePath("/journal");
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to create entry.");
  }
}

export async function updateJournalEntryAction(
  entryId: unknown,
  input: unknown,
): Promise<JournalActionResult> {
  if (!(await isAuthenticated())) return { ok: false, message: "Sign in to use Journal." };

  const parsedId = entryIdSchema.safeParse(entryId);
  if (!parsedId.success) return { ok: false, message: "Invalid entry id." };

  const parsed = parseJournalEntryUpdateInput(input);
  if ("error" in parsed) return { ok: false, message: parsed.error };

  try {
    await journalService.updateEntry(parsedId.data, parsed);
    revalidatePath("/journal");
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to update entry.");
  }
}

export async function deleteJournalEntryAction(entryId: unknown): Promise<JournalActionResult> {
  if (!(await isAuthenticated())) return { ok: false, message: "Sign in to use Journal." };

  const parsedId = entryIdSchema.safeParse(entryId);
  if (!parsedId.success) return { ok: false, message: "Invalid entry id." };

  try {
    await journalService.deleteEntry(parsedId.data);
    revalidatePath("/journal");
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to delete entry.");
  }
}
