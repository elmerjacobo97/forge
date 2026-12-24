import { useSyncExternalStore } from "react";

const STORAGE_KEY = "forge:reviewer-name";
const listeners = new Set<() => void>();

/** Keeps the name when the browser blocks storage, such as in some private windows. */
let currentName: string | null = null;

function readName(): string {
  if (currentName === null) {
    try {
      currentName = window.localStorage.getItem(STORAGE_KEY) ?? "";
    } catch {
      currentName = "";
    }
  }
  return currentName;
}

function writeName(name: string) {
  currentName = name;
  try {
    window.localStorage.setItem(STORAGE_KEY, name);
  } catch {
    // The name still lasts until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The reader's name, shared by every comment form so they type it only once. */
export function useReviewerName() {
  const name = useSyncExternalStore(subscribe, readName, () => "");
  return [name, writeName] as const;
}
