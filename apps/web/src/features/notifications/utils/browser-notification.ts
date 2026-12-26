import { readCookie, writeCookie } from "@/lib/cookies";
import type { AppNotification } from "../types";

export type BrowserNotificationStatus = NotificationPermission | "unsupported";

const MUTED_COOKIE = "forge_browser_alerts_muted";

export function getBrowserNotificationPermission(): BrowserNotificationStatus {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return window.Notification.permission;
}

export function loadBrowserAlertsMuted(): boolean {
  if (typeof document === "undefined") return false;
  return readCookie(MUTED_COOKIE) === "1";
}

export function saveBrowserAlertsMuted(muted: boolean): void {
  if (typeof document === "undefined") return;
  writeCookie(MUTED_COOKIE, muted ? "1" : "0");
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationStatus> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    return await window.Notification.requestPermission();
  } catch {
    return window.Notification.permission;
  }
}

/**
 * Displays a native OS/browser notification only when the user has opted in,
 * has not muted alerts locally, and the Forge tab is currently hidden.
 */
export function showBrowserNotification(
  notification: AppNotification,
  onSelect?: (notification: AppNotification) => void,
): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (!document.hidden) return false;
  if (getBrowserNotificationPermission() !== "granted") return false;
  if (loadBrowserAlertsMuted()) return false;

  try {
    const instance = new window.Notification(notification.title, {
      body: notification.body ?? undefined,
      tag: notification.id,
    });
    instance.onclick = () => {
      window.focus();
      onSelect?.(notification);
      instance.close();
    };
    return true;
  } catch {
    return false;
  }
}
