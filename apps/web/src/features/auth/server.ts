import "server-only";

import { cache } from "react";

import { profileAvatarUrl } from "@/features/auth/profile";
import type { AuthUser } from "@/features/auth/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function profileName(metadata: unknown): string {
  if (typeof metadata !== "object" || metadata === null || !("name" in metadata))
    return "Developer";
  return typeof metadata.name === "string" && metadata.name ? metadata.name : "Developer";
}

export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  return {
    id: data.user.id,
    email: data.user.email ?? "",
    name: profileName(data.user.user_metadata),
    avatarUrl: profileAvatarUrl(data.user.user_metadata),
  };
});
