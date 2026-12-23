"use server";

import { postCreateSchema, postUpdateSchema } from "@forge/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/features/auth/server";
import { postsService } from "./services/posts-service";
import type { Post } from "./types";

type Failure = { ok: false; message: string };
export type SavePostResult = { ok: true; post: Post } | Failure;
export type DeletePostResult = { ok: true } | Failure;

const SIGNED_OUT: Failure = { ok: false, message: "Sign in to use Posts." };
const postIdSchema = z.uuid("Invalid post id.");

function failure(error: unknown, fallback: string): Failure {
  if (error instanceof z.ZodError) {
    return { ok: false, message: error.issues[0]?.message ?? "Invalid input." };
  }
  return { ok: false, message: error instanceof Error && error.message ? error.message : fallback };
}

export async function createPostAction(input: unknown): Promise<SavePostResult> {
  if (!(await getCurrentUser())) return SIGNED_OUT;

  try {
    const post = await postsService.createPost(postCreateSchema.parse(input));
    revalidatePath("/posts");
    return { ok: true, post };
  } catch (error) {
    return failure(error, "Failed to create post.");
  }
}

export async function updatePostAction(postId: unknown, input: unknown): Promise<SavePostResult> {
  if (!(await getCurrentUser())) return SIGNED_OUT;

  try {
    const id = postIdSchema.parse(postId);
    const post = await postsService.updatePost(id, postUpdateSchema.parse(input));
    revalidatePath("/posts");
    return { ok: true, post };
  } catch (error) {
    return failure(error, "Failed to update post.");
  }
}

export async function deletePostAction(postId: unknown): Promise<DeletePostResult> {
  if (!(await getCurrentUser())) return SIGNED_OUT;

  try {
    await postsService.deletePost(postIdSchema.parse(postId));
    revalidatePath("/posts");
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to delete post.");
  }
}
