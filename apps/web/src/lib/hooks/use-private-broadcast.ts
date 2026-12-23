"use client";

import { useEffect } from "react";

import { supabase } from "@/lib/supabase/browser";

/**
 * Subscribes to one event of the signed-in user's private channel (`<scope>:<userId>`).
 * `onPayload` must be stable (useCallback) to avoid resubscribing every render.
 */
export function usePrivateBroadcast(
  scope: string,
  event: string,
  userId: string | undefined,
  onPayload: (payload: unknown) => void,
) {
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function connect() {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (accessToken) await supabase.realtime.setAuth(accessToken);
      if (cancelled) return;

      channel = supabase
        .channel(`${scope}:${userId}`, { config: { private: true } })
        .on("broadcast", { event }, ({ payload }) => onPayload(payload))
        .subscribe((status, error) => {
          if (!cancelled && status === "CHANNEL_ERROR") {
            console.warn(
              `[${scope}] realtime subscribe failed: ${error?.message ?? "unknown error"}`,
            );
          }
        });
    }

    connect().catch((error: unknown) => {
      if (!cancelled) console.warn(`[${scope}] realtime connection failed`, error);
    });

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [scope, event, userId, onPayload]);
}
