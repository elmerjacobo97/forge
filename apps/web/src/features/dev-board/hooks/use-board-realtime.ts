"use client";

import { useEffect } from "react";

import { supabase } from "@/lib/supabase/browser";
import {
  COMMENT_EVENT,
  TICKET_EVENT,
  parseCommentChange,
  parseTicketChange,
  type CommentChange,
  type TicketChange,
} from "../utils/board-realtime";

export interface BoardRealtimeHandlers {
  onTicketChange: (change: TicketChange) => void;
  onCommentChange: (change: CommentChange) => void;
}

/**
 * Subscribes to the signed-in user's private Dev Board channel. Events patch
 * the board in place; the client reconnects and resubscribes after drops.
 * Handlers must be stable (useCallback) to avoid resubscribing every render.
 */
export function useBoardRealtime(userId: string, handlers: BoardRealtimeHandlers) {
  const { onTicketChange, onCommentChange } = handlers;

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const handleTicket = (payload: unknown) => {
      const change = parseTicketChange(payload);
      if (change) onTicketChange(change);
    };

    const handleComment = (payload: unknown) => {
      const change = parseCommentChange(payload);
      if (change) onCommentChange(change);
    };

    async function connect() {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (accessToken) await supabase.realtime.setAuth(accessToken);
      if (cancelled) return;

      channel = supabase
        .channel(`dev-board:${userId}`, { config: { private: true } })
        .on("broadcast", { event: TICKET_EVENT }, ({ payload }) => handleTicket(payload))
        .on("broadcast", { event: COMMENT_EVENT }, ({ payload }) => handleComment(payload))
        .subscribe((status, error) => {
          if (!cancelled && status === "CHANNEL_ERROR") {
            console.warn(
              `[dev-board] realtime subscribe failed: ${error?.message ?? "unknown error"}`,
            );
          }
        });
    }

    connect().catch((error: unknown) => {
      if (!cancelled) console.warn("[dev-board] realtime connection failed", error);
    });

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId, onTicketChange, onCommentChange]);
}
