import { useEffect, useSyncExternalStore } from "react";
import { z } from "zod";

const STORAGE_KEY = "forge:open-doc-groups";
const openGroupsSchema = z.array(z.string());
const listeners = new Set<() => void>();

/** Keeps the open groups when the browser blocks storage, such as in some private windows. */
let currentGroups: string[] | null = null;

function readOpenGroups(): string[] {
  if (currentGroups === null) {
    try {
      const stored: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      currentGroups = openGroupsSchema.parse(stored);
    } catch {
      currentGroups = [];
    }
  }
  return currentGroups;
}

function setGroupOpen(key: string, isOpen: boolean) {
  const groups = readOpenGroups();
  if (groups.includes(key) === isOpen) return;

  currentGroups = isOpen ? [...groups, key] : groups.filter((group) => group !== key);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentGroups));
  } catch {
    // The open groups still last until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Groups the user left open. Opening a doc also opens its group, so the doc is never hidden. */
export function useOpenDocGroups(activeGroupKey: string | null) {
  const openGroups = useSyncExternalStore(subscribe, readOpenGroups, () => null);

  useEffect(() => {
    if (activeGroupKey) setGroupOpen(activeGroupKey, true);
  }, [activeGroupKey]);

  function isGroupOpen(key: string): boolean {
    return openGroups === null ? key === activeGroupKey : openGroups.includes(key);
  }

  return { isGroupOpen, setGroupOpen };
}
