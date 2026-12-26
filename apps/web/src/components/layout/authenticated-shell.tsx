"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { CommandPalette } from "@/components/command-palette";
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Header } from "@/components/layout/header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthUserProvider } from "@/features/auth/components/auth-user-provider";
import type { AuthUser } from "@/features/auth/types";
import type { Project } from "@/features/dev-board/types/project";
import type { NotificationsInitialData } from "@/features/notifications/types";
import { QuickLogDialog } from "@/features/work-log/components/quick-log-dialog";
import { getToolByPath, tools } from "@/lib/tools";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
}

const EMPTY_NOTIFICATIONS: NotificationsInitialData = {
  notifications: [],
  unreadCount: 0,
};

export function AuthenticatedShell({
  children,
  user,
  version,
  projects = [],
  initialNotifications = EMPTY_NOTIFICATIONS,
  isSidebarOpen = true,
}: {
  children: React.ReactNode;
  user: AuthUser;
  version: string;
  projects?: Project[];
  initialNotifications?: NotificationsInitialData;
  isSidebarOpen?: boolean;
}) {
  const pathname = usePathname();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const tool = getToolByPath(pathname) ?? tools[0];

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!event.metaKey && !event.ctrlKey) return;
      const key = event.key.toLowerCase();
      if (key === "k" && !event.shiftKey) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        setShortcutsOpen(false);
        setQuickLogOpen(false);
      } else if (event.key === "/") {
        event.preventDefault();
        setShortcutsOpen((open) => !open);
        setPaletteOpen(false);
        setQuickLogOpen(false);
      } else if (key === "l" && event.shiftKey) {
        if (isEditableElement(event.target)) return;
        event.preventDefault();
        setQuickLogOpen((open) => !open);
        setPaletteOpen(false);
        setShortcutsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <AuthUserProvider user={user}>
      <TooltipProvider delay={300}>
        <SidebarProvider defaultOpen={isSidebarOpen}>
          <AppSidebar
            activePath={pathname}
            version={version}
          />
          <SidebarInset className="min-w-0 bg-background text-foreground">
            <Header
              tool={tool}
              path={pathname}
              projects={projects}
              user={user}
              initialNotifications={initialNotifications}
              onOpenPalette={() => setPaletteOpen(true)}
            />
            <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">{children}</main>
          </SidebarInset>
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            onOpenQuickLog={() => setQuickLogOpen(true)}
            projects={projects}
          />
          <KeyboardShortcuts
            open={shortcutsOpen}
            onOpenChange={setShortcutsOpen}
          />
          <QuickLogDialog
            open={quickLogOpen}
            onOpenChange={setQuickLogOpen}
            projects={projects}
          />
        </SidebarProvider>
        <Toaster
          position="bottom-right"
          closeButton
        />
      </TooltipProvider>
    </AuthUserProvider>
  );
}
