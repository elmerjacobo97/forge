"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getTimeEntriesAction } from "../actions";
import type { TimeEntry } from "../types/analytics";

interface TimeEntriesState {
  ticketId: string | null;
  entries: TimeEntry[];
  error: string | null;
}

export function useTimeEntries(ticketId: string | null, enabled: boolean) {
  const [state, setState] = useState<TimeEntriesState>({
    ticketId: null,
    entries: [],
    error: null,
  });
  const requestRef = useRef(0);

  const load = useCallback(() => {
    if (!ticketId || !enabled) return;

    const activeId = ticketId;
    const requestId = ++requestRef.current;

    getTimeEntriesAction(activeId)
      .then((result) => {
        if (requestRef.current !== requestId) return;
        if (!result.ok) {
          setState({ ticketId: activeId, entries: [], error: result.message });
          return;
        }
        setState({ ticketId: activeId, entries: result.data, error: null });
      })
      .catch((error: unknown) => {
        if (requestRef.current !== requestId) return;
        setState({
          ticketId: activeId,
          entries: [],
          error: error instanceof Error ? error.message : "Failed to load ticket time.",
        });
      });
  }, [ticketId, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  if (!ticketId || !enabled) {
    return { entries: [] as TimeEntry[], isLoading: false, error: null, refresh: load };
  }

  const isCurrent = state.ticketId === ticketId;
  return {
    entries: isCurrent ? state.entries : ([] as TimeEntry[]),
    isLoading: !isCurrent,
    error: isCurrent ? state.error : null,
    refresh: load,
  };
}
