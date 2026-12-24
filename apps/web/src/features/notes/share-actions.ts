"use server";

import {
  noteCommentCreateSchema,
  shareTokenSchema,
  type DocComment,
} from "@forge/core";
import { revalidatePath } from "next/cache";

import { sharedDocService } from "./services/shared-doc-service";

export type PublicCommentActionResult =
  | { ok: true; comment: DocComment }
  | { ok: false; message: string };

export async function addPublicDocCommentAction(
  token: unknown,
  input: unknown,
): Promise<PublicCommentActionResult> {
  const parsedToken = shareTokenSchema.safeParse(token);
  if (!parsedToken.success) {
    return { ok: false, message: "Shared document not found." };
  }

  const parsedInput = noteCommentCreateSchema.safeParse(input);
  if (!parsedInput.success) {
    return {
      ok: false,
      message: parsedInput.error.issues[0]?.message ?? "Invalid comment input.",
    };
  }

  try {
    const comment = await sharedDocService.addSharedDocComment(
      parsedToken.data,
      parsedInput.data,
    );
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
