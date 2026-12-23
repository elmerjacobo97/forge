"use client";

import { useDebouncedRefresh } from "@/lib/hooks/use-debounced-refresh";
import { usePrivateBroadcast } from "@/lib/hooks/use-private-broadcast";

/** Reloads the page data when an agent, or another tab, changes a post. */
export function PostsRealtimeRefresh({ userId }: { userId: string }) {
  usePrivateBroadcast("posts", "posts:change", userId, useDebouncedRefresh());

  return null;
}
