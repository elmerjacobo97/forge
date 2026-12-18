import type { AppNotification } from "../types";

export type BrowserNotificationStatus = NotificationPermission | "unsupported";

const MUTED_STORAGE_KEY = "forge:browser-notifications-muted";

export function getBrowserNotificationPermission(): BrowserNotificationStatus {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return window.Notification.permission;
}

export function loadBrowserAlertsMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveBrowserAlertsMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (muted) {
      window.localStorage.setItem(MUTED_STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(MUTED_STORAGE_KEY);
    }
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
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
