"use client";

import { useEffect } from "react";

import { supabase } from "@/lib/supabase/browser";
import { WORK_LOG_EVENT, parseWorkLogChange, type WorkLogChange } from "../utils/work-log-realtime";

/**
 * Subscribes to the signed-in user's private Work Log channel.
 * Handlers must be stable (useCallback) to avoid resubscribing every render.
 */
export function useWorkLogRealtime(
  userId: string | undefined,
  onWorkLogChange: (change: WorkLogChange) => void,
) {
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const handleWorkLog = (payload: unknown) => {
      const change = parseWorkLogChange(payload);
      if (change) onWorkLogChange(change);
    };

    async function connect() {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (accessToken) await supabase.realtime.setAuth(accessToken);
      if (cancelled) return;

      channel = supabase
        .channel(`work-log:${userId}`, { config: { private: true } })
        .on("broadcast", { event: WORK_LOG_EVENT }, ({ payload }) => handleWorkLog(payload))
        .subscribe((status, error) => {
          if (!cancelled && status === "CHANNEL_ERROR") {
            console.warn(
              `[work-log] realtime subscribe failed: ${error?.message ?? "unknown error"}`,
            );
          }
        });
    }

    connect().catch((error: unknown) => {
      if (!cancelled) console.warn("[work-log] realtime connection failed", error);
    });

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId, onWorkLogChange]);
}
