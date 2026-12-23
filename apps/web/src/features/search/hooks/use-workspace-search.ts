"use client";

import { useEffect, useState } from "react";

import { useDebounce } from "@/lib/hooks/use-debounce";
import { SEARCH_DEBOUNCE_MS, SEARCH_MAX_QUERY_LENGTH, SEARCH_MIN_QUERY_LENGTH } from "../config";
import type { WorkspaceSearchResults } from "../types";

interface SearchResponse {
  query: string;
  results: WorkspaceSearchResults;
  hasFailed: boolean;
}

const NO_RESULTS: WorkspaceSearchResults = { docs: [], tickets: [], posts: [] };

async function fetchResults(query: string, signal: AbortSignal): Promise<WorkspaceSearchResults> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) throw new Error("Failed to search.");
  return response.json();
}

/** Searches docs, tickets, and posts on the server while the user types. */
export function useWorkspaceSearch(input: string) {
  const query = input.trim().slice(0, SEARCH_MAX_QUERY_LENGTH);
  const debouncedQuery = useDebounce(query, SEARCH_DEBOUNCE_MS);
  const [response, setResponse] = useState<SearchResponse | null>(null);

  useEffect(() => {
    if (debouncedQuery.length < SEARCH_MIN_QUERY_LENGTH) return;

    const controller = new AbortController();
    fetchResults(debouncedQuery, controller.signal)
      .then((results) => setResponse({ query: debouncedQuery, results, hasFailed: false }))
      .catch(() => {
        if (controller.signal.aborted) return;
        setResponse({ query: debouncedQuery, results: NO_RESULTS, hasFailed: true });
      });
    return () => controller.abort();
  }, [debouncedQuery]);

  if (query.length < SEARCH_MIN_QUERY_LENGTH) {
    return { results: NO_RESULTS, isSearching: false, hasFailed: false };
  }
  // Older results stay visible while the next ones load, so the list does not flicker.
  return {
    results: response?.results ?? NO_RESULTS,
    isSearching: response?.query !== query,
    hasFailed: response?.query === query && response.hasFailed,
  };
}
