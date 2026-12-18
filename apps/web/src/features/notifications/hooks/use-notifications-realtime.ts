"use client";

import { useEffect } from "react";

import { supabase } from "@/lib/supabase/browser";
import {
  NOTIFICATION_EVENT,
  parseNotificationChange,
  type NotificationChange,
} from "../utils/notifications-realtime";

/**
 * Subscribes to the signed-in user's private Notifications channel (`notifications:<userId>`).
 * Handlers must be stable (useCallback) to avoid resubscribing every render.
 */
export function useNotificationsRealtime(
  userId: string | undefined,
  onNotificationChange: (change: NotificationChange) => void,
) {
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const handleMessage = (payload: unknown) => {
      const change = parseNotificationChange(payload);
      if (change) onNotificationChange(change);
    };

    async function connect() {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (accessToken) await supabase.realtime.setAuth(accessToken);
      if (cancelled) return;

      channel = supabase
        .channel(`notifications:${userId}`, { config: { private: true } })
        .on("broadcast", { event: NOTIFICATION_EVENT }, ({ payload }) => handleMessage(payload))
        .subscribe((status, error) => {
          if (!cancelled && status === "CHANNEL_ERROR") {
            console.warn(
              `[notifications] realtime subscribe failed: ${error?.message ?? "unknown error"}`,
            );
          }
        });
    }

    connect().catch((error: unknown) => {
      if (!cancelled) console.warn("[notifications] realtime connection failed", error);
    });

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId, onNotificationChange]);
}
