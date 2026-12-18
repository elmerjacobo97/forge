"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  BellIcon,
  BellOffIcon,
  BellRingIcon,
  CheckmarkCircle01Icon,
  Delete02Icon,
  Message01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  deleteNotificationAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "../actions";
import { useNotificationsRealtime } from "../hooks/use-notifications-realtime";
import type { AppNotification, NotificationsInitialData } from "../types";
import {
  getBrowserNotificationPermission,
  loadBrowserAlertsMuted,
  requestBrowserNotificationPermission,
  saveBrowserAlertsMuted,
  showBrowserNotification,
  type BrowserNotificationStatus,
} from "../utils/browser-notification";
import type { NotificationChange } from "../utils/notifications-realtime";
import {
  applyRealtimeNotification,
  markAllNotificationsReadInState,
  markNotificationReadInState,
  removeNotificationFromState,
} from "../utils/notifications-state";

interface NotificationBellProps {
  userId?: string;
  initialData: NotificationsInitialData;
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistanceToNow(date, { addSuffix: true });
}

export function NotificationBell({ userId, initialData }: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<NotificationsInitialData>(initialData);
  const [prevInitial, setPrevInitial] = useState(initialData);
  const [browserPermission, setBrowserPermission] =
    useState<BrowserNotificationStatus>("unsupported");
  const [browserMuted, setBrowserMuted] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (initialData !== prevInitial) {
    setPrevInitial(initialData);
    setState(initialData);
  }

  const handleSelectNotification = useCallback(
    (notification: AppNotification) => {
      setOpen(false);
      if (notification.readAt === null) {
        setState((current) => markNotificationReadInState(current, notification.id));
        void markNotificationReadAction(notification.id);
      }
      if (notification.href) {
        router.push(notification.href);
      }
    },
    [router],
  );

  const handleRealtimeChange = useCallback(
    (change: NotificationChange) => {
      setState((current) => applyRealtimeNotification(current, change));

      if (change.action !== "insert") return;

      const { notification } = change;
      toast.message(notification.title, {
        description: notification.body ?? undefined,
        action: notification.href
          ? {
              label: "Open",
              onClick: () => handleSelectNotification(notification),
            }
          : undefined,
      });

      showBrowserNotification(notification, handleSelectNotification);
    },
    [handleSelectNotification],
  );

  useNotificationsRealtime(userId, handleRealtimeChange);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setBrowserPermission(getBrowserNotificationPermission());
      setBrowserMuted(loadBrowserAlertsMuted());
    }
  }

  function handleMarkAllRead() {
    const snapshot = state;
    setState((current) => markAllNotificationsReadInState(current));
    startTransition(async () => {
      const result = await markAllNotificationsReadAction();
      if (!result.ok) {
        setState(snapshot);
        toast.error(result.message);
      }
    });
  }

  function handleDelete(notificationId: string) {
    const snapshot = state;
    setState((current) => removeNotificationFromState(current, notificationId));
    startTransition(async () => {
      const result = await deleteNotificationAction(notificationId);
      if (!result.ok) {
        setState(snapshot);
        toast.error(result.message);
      }
    });
  }

  async function handleEnableBrowserAlerts() {
    const status = await requestBrowserNotificationPermission();
    setBrowserPermission(status);
    if (status === "granted") {
      saveBrowserAlertsMuted(false);
      setBrowserMuted(false);
      toast.success("Browser alerts enabled.");
    } else if (status === "denied") {
      toast.error("Browser alerts are blocked in your browser settings.");
    }
  }

  function handleToggleBrowserMute() {
    const nextMuted = !browserMuted;
    saveBrowserAlertsMuted(nextMuted);
    setBrowserMuted(nextMuted);
    toast.success(nextMuted ? "Browser alerts muted." : "Browser alerts unmuted.");
  }

  const badgeLabel = state.unreadCount > 9 ? "9+" : String(state.unreadCount);

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="relative text-muted-foreground"
            aria-label={
              state.unreadCount > 0
                ? `Notifications (${state.unreadCount} unread)`
                : "Notifications"
            }
          />
        }
      >
        <HugeiconsIcon
          icon={state.unreadCount > 0 ? BellRingIcon : BellIcon}
          strokeWidth={2}
        />
        {state.unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold leading-none text-primary-foreground"
          >
            {badgeLabel}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        className="w-80 gap-0 overflow-hidden p-0 sm:w-96"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Notifications
            </h2>
            {state.unreadCount > 0 ? (
              <Badge
                variant="secondary"
                className="h-4 px-1.5 font-mono text-[10px]"
              >
                {state.unreadCount}
              </Badge>
            ) : null}
          </div>

          {state.unreadCount > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 gap-1 px-2 text-[11px]"
              disabled={isPending}
              onClick={handleMarkAllRead}
            >
              <HugeiconsIcon
                icon={CheckmarkCircle01Icon}
                strokeWidth={2}
                className="size-3"
              />
              Mark all read
            </Button>
          ) : null}
        </div>

        {state.notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
            <HugeiconsIcon
              icon={BellIcon}
              strokeWidth={1.75}
              className="size-6 text-muted-foreground/50"
            />
            <p className="text-xs font-medium">All caught up</p>
            <p className="text-[11px] text-muted-foreground">
              New Doc comments and alerts will appear here in real time.
            </p>
          </div>
        ) : (
          <ScrollArea className="max-h-96">
            <ul className="divide-y divide-border">
              {state.notifications.map((notification) => {
                const isUnread = notification.readAt === null;
                return (
                  <li
                    key={notification.id}
                    className={cn(
                      "group flex items-start gap-2 px-3.5 py-2.5 transition-colors hover:bg-muted/40",
                      isUnread && "bg-primary/[0.04]",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectNotification(notification)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      <span className="relative mt-0.5 shrink-0 text-muted-foreground">
                        <HugeiconsIcon
                          icon={Message01Icon}
                          strokeWidth={2}
                          className="size-3.5"
                        />
                        {isUnread ? (
                          <span
                            aria-label="Unread"
                            className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-primary"
                          />
                        ) : null}
                      </span>

                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span
                          className={cn(
                            "block text-xs leading-snug",
                            isUnread ? "font-medium text-foreground" : "text-muted-foreground",
                          )}
                        >
                          {notification.title}
                        </span>
                        {notification.body ? (
                          <span className="line-clamp-2 block text-[11px] text-muted-foreground">
                            {notification.body}
                          </span>
                        ) : null}
                        <span className="block text-[10px] text-muted-foreground/80">
                          {formatRelativeTime(notification.createdAt)}
                        </span>
                      </span>
                    </button>

                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="size-6 shrink-0 text-muted-foreground opacity-70 hover:text-destructive hover:opacity-100"
                      aria-label={`Dismiss notification: ${notification.title}`}
                      disabled={isPending}
                      onClick={() => handleDelete(notification.id)}
                    >
                      <HugeiconsIcon
                        icon={Delete02Icon}
                        strokeWidth={2}
                        className="size-3"
                      />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        )}

        {browserPermission !== "unsupported" ? (
          <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-3.5 py-2">
            {browserPermission === "default" ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 w-full justify-start gap-1.5 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={() => void handleEnableBrowserAlerts()}
              >
                <HugeiconsIcon
                  icon={BellRingIcon}
                  strokeWidth={2}
                  className="size-3.5"
                />
                Enable browser alerts (background tabs)
              </Button>
            ) : browserPermission === "granted" ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 w-full justify-start gap-1.5 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={handleToggleBrowserMute}
              >
                <HugeiconsIcon
                  icon={browserMuted ? BellOffIcon : BellRingIcon}
                  strokeWidth={2}
                  className="size-3.5"
                />
                {browserMuted ? "Browser alerts muted · Turn on" : "Browser alerts on · Mute"}
              </Button>
            ) : (
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <HugeiconsIcon
                  icon={BellOffIcon}
                  strokeWidth={2}
                  className="size-3.5 shrink-0"
                />
                Browser alerts blocked in site settings
              </p>
            )}
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
