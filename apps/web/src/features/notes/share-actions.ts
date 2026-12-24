"use server";

import {
  noteCommentCreateSchema,
  shareTokenSchema,
  type DocComment,
  type DocSection,
} from "@forge/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { sharedDocService } from "./services/shared-doc-service";
import { extractHeadings } from "./utils/extract-headings";

const publicCommentSchema = noteCommentCreateSchema.extend({
  sectionId: z.string().min(1).max(300).optional(),
});

export type PublicCommentActionResult =
  | { ok: true; comment: DocComment }
  | { ok: false; message: string };

/** Takes the title from the doc itself, so a reader cannot make one up. */
async function findSection(token: string, sectionId: string): Promise<DocSection> {
  const doc = await sharedDocService.getSharedDoc(token);
  if (!doc) throw new Error("Shared document not found.");

  const heading = extractHeadings(doc.content).find(({ id }) => id === sectionId);
  if (!heading) throw new Error("This section changed. Reload the page and try again.");
  return { id: heading.id, title: heading.text };
}

export async function addPublicDocCommentAction(
  token: unknown,
  input: unknown,
): Promise<PublicCommentActionResult> {
  const parsedToken = shareTokenSchema.safeParse(token);
  if (!parsedToken.success) {
    return { ok: false, message: "Shared document not found." };
  }

  const parsedInput = publicCommentSchema.safeParse(input);
  if (!parsedInput.success) {
    return {
      ok: false,
      message: parsedInput.error.issues[0]?.message ?? "Invalid comment input.",
    };
  }

  try {
    const { sectionId, ...input } = parsedInput.data;
    const section = sectionId ? await findSection(parsedToken.data, sectionId) : undefined;
    const comment = await sharedDocService.addSharedDocComment(parsedToken.data, {
      ...input,
      ...(section ? { section } : {}),
    });
    revalidatePath(`/s/${parsedToken.data}`);
    revalidatePath("/s/p/[token]/[docToken]", "page");
    return { ok: true, comment };
  } catch (error) {
    if (error instanceof Error && error.message) {
      return { ok: false, message: error.message };
    }
    return { ok: false, message: "Failed to post comment." };
  }
}
