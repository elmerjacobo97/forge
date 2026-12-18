"use client";

import { useEffect } from "react";

import { supabase } from "@/lib/supabase/browser";
import {
  DOC_COMMENT_EVENT,
  DOC_EVENT,
  parseDocChange,
  parseDocCommentChange,
  type DocChange,
  type DocCommentChange,
} from "../utils/docs-realtime";

export interface DocsRealtimeHandlers {
  onDocChange?: (change: DocChange) => void;
  onCommentChange?: (change: DocCommentChange) => void;
}

/**
 * Subscribes to the signed-in user's private Docs channel (`docs:<userId>`).
 * Handlers must be stable (useCallback) to avoid resubscribing every render.
 */
export function useDocsRealtime(userId: string | undefined, handlers: DocsRealtimeHandlers) {
  const { onDocChange, onCommentChange } = handlers;

  useEffect(() => {
    if (!userId || (!onDocChange && !onCommentChange)) return;

    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const handleDoc = (payload: unknown) => {
      if (!onDocChange) return;
      const change = parseDocChange(payload);
      if (change) onDocChange(change);
    };

    const handleComment = (payload: unknown) => {
      if (!onCommentChange) return;
      const change = parseDocCommentChange(payload);
      if (change) onCommentChange(change);
    };

    async function connect() {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (accessToken) await supabase.realtime.setAuth(accessToken);
      if (cancelled) return;

      let nextChannel = supabase.channel(`docs:${userId}`, { config: { private: true } });
      if (onDocChange) {
        nextChannel = nextChannel.on("broadcast", { event: DOC_EVENT }, ({ payload }) =>
          handleDoc(payload),
        );
      }
      if (onCommentChange) {
        nextChannel = nextChannel.on("broadcast", { event: DOC_COMMENT_EVENT }, ({ payload }) =>
          handleComment(payload),
        );
      }

      channel = nextChannel.subscribe((status, error) => {
        if (!cancelled && status === "CHANNEL_ERROR") {
          console.warn(`[docs] realtime subscribe failed: ${error?.message ?? "unknown error"}`);
        }
      });
    }

    connect().catch((error: unknown) => {
      if (!cancelled) console.warn("[docs] realtime connection failed", error);
    });

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId, onDocChange, onCommentChange]);
}
