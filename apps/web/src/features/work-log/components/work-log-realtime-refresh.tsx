"use client";

import { useDebouncedRefresh } from "@/lib/hooks/use-debounced-refresh";
import { useWorkLogRealtime } from "../hooks/use-work-log-realtime";

interface WorkLogRealtimeRefreshProps {
  userId?: string;
}

/**
 * Listens for Work Log realtime broadcasts and triggers a debounced server refresh
 * so Server Components like `/today` stay in sync with CLI/MCP mutations.
 */
export function WorkLogRealtimeRefresh({ userId }: WorkLogRealtimeRefreshProps) {
  const refresh = useDebouncedRefresh();
  useWorkLogRealtime(userId, refresh);

  return null;
}
