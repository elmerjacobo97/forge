import { useSyncExternalStore } from "react";

import { readCookie, writeCookie } from "@/lib/cookies";

const listeners = new Set<() => void>();

/** Keeps the values when the browser blocks cookies. */
const memory = new Map<string, string>();

export function getCookieValue(name: string): string {
  return readCookie(name) ?? memory.get(name) ?? "";
}

export function setCookieValue(name: string, value: string): void {
  memory.set(name, value);
  writeCookie(name, value);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** A saved UI choice. Pass what the server read from the cookie, so the first paint matches. */
export function useCookieValue(name: string, serverValue = ""): string {
  return useSyncExternalStore(
    subscribe,
    () => getCookieValue(name),
    () => serverValue,
  );
}
