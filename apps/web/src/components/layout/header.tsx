"use client";

import { useTransition } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon, Search01Icon } from "@hugeicons/core-free-icons";

import { HeaderBreadcrumb } from "@/components/layout/header-breadcrumb";
import { NavUser } from "@/components/layout/nav-user";
import { ThemeToggleButton } from "@/components/theme-toggle-button";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { signOutAction } from "@/features/auth/actions";
import type { AuthUser } from "@/features/auth/types";
import type { Project } from "@/features/dev-board/types/project";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import type { NotificationsInitialData } from "@/features/notifications/types";
import type { ToolDef } from "@/lib/tools";

interface HeaderProps {
  tool: ToolDef;
  path: string;
  projects: Project[];
  user: AuthUser;
  initialNotifications: NotificationsInitialData;
  onOpenPalette: () => void;
  onOpenQuickLog: () => void;
}

export function Header({
  tool,
  path,
  projects,
  user,
  initialNotifications,
  onOpenPalette,
  onOpenQuickLog,
}: HeaderProps) {
  const [isSigningOut, startSignOut] = useTransition();
  return (
    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-2 border-b border-border/60 bg-background/80 backdrop-blur-md transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex min-w-0 flex-1 items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mr-2 data-vertical:h-4 data-vertical:self-auto"
        />
        <HeaderBreadcrumb
          tool={tool}
          path={path}
          projects={projects}
        />
      </div>
      <div className="flex shrink-0 items-center gap-1 pr-4">
        {!tool.hasOwnLogWork ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onOpenQuickLog}
                  aria-label="Log work"
                />
              }
            >
              <HugeiconsIcon
                icon={PlusSignIcon}
                strokeWidth={2}
                data-icon="inline-start"
              />
              <span className="hidden sm:inline">Log work</span>
            </TooltipTrigger>
            <TooltipContent>Log work (⌘⇧L)</TooltipContent>
          </Tooltip>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          onClick={onOpenPalette}
          className="text-muted-foreground lg:w-52 lg:justify-start"
          aria-label="Search"
        >
          <HugeiconsIcon
            icon={Search01Icon}
            strokeWidth={2}
            data-icon="inline-start"
          />
          <span className="hidden lg:inline">Search…</span>
          <Kbd className="ml-auto hidden lg:inline-flex">⌘K</Kbd>
        </Button>
        <NotificationBell
          userId={user.id}
          initialData={initialNotifications}
        />
        <ThemeToggleButton />
        <NavUser
          user={{
            name: user.name || "Developer",
            email: user.email,
            avatarUrl: user.avatarUrl,
          }}
          pending={isSigningOut}
          onSignOut={() => startSignOut(() => signOutAction())}
        />
      </div>
    </header>
  );
}
