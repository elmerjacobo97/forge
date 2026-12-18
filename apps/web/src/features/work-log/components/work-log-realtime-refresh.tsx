"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { useWorkLogRealtime } from "../hooks/use-work-log-realtime";

const REFRESH_DEBOUNCE_MS = 150;

interface WorkLogRealtimeRefreshProps {
  userId?: string;
}

/**
 * Listens for Work Log realtime broadcasts and triggers a debounced server refresh
 * so Server Components like `/today` stay in sync with CLI/MCP mutations.
 */
export function WorkLogRealtimeRefresh({ userId }: WorkLogRealtimeRefreshProps) {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const handleChange = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      router.refresh();
    }, REFRESH_DEBOUNCE_MS);
  }, [router]);

  useWorkLogRealtime(userId, handleChange);

  return null;
}
