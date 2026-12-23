"use client";

import { useCallback } from "react";

import { usePrivateBroadcast } from "@/lib/hooks/use-private-broadcast";
import { WORK_LOG_EVENT, parseWorkLogChange, type WorkLogChange } from "../utils/work-log-realtime";

/**
 * Subscribes to the signed-in user's private Work Log channel.
 * Handlers must be stable (useCallback) to avoid resubscribing every render.
 */
export function useWorkLogRealtime(
  userId: string | undefined,
  onWorkLogChange: (change: WorkLogChange) => void,
) {
  const handlePayload = useCallback(
    (payload: unknown) => {
      const change = parseWorkLogChange(payload);
      if (change) onWorkLogChange(change);
    },
    [onWorkLogChange],
  );

  usePrivateBroadcast("work-log", WORK_LOG_EVENT, userId, handlePayload);
}
