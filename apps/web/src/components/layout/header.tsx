"use client";

import { useTransition } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon, Search01Icon } from "@hugeicons/core-free-icons";

import { NavUser } from "@/components/layout/nav-user";
import { ThemeToggleButton } from "@/components/theme-toggle-button";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { signOutAction } from "@/features/auth/actions";
import type { AuthUser } from "@/features/auth/types";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import type { NotificationsInitialData } from "@/features/notifications/types";
import type { ToolDef } from "@/lib/tools";

interface HeaderProps {
  tool: ToolDef;
  user: AuthUser;
  initialNotifications: NotificationsInitialData;
  onOpenPalette: () => void;
  onOpenQuickLog: () => void;
}

export function Header({
  tool,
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
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem className="hidden md:block">
              <span>{tool.category}</span>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              <BreadcrumbPage>{tool.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex shrink-0 items-center gap-1 pr-4">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="sm"
                variant="outline"
                onClick={onOpenQuickLog}
                className="gap-1.5"
                aria-label="Log work"
              />
            }
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
              className="size-3.5"
            />
            <span className="hidden sm:inline">Log work</span>
          </TooltipTrigger>
          <TooltipContent>Log work (⌘⇧L)</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={onOpenPalette}
                className="text-muted-foreground"
                aria-label="Open command palette"
              />
            }
          >
            <HugeiconsIcon
              icon={Search01Icon}
              strokeWidth={2}
            />
          </TooltipTrigger>
          <TooltipContent>Command palette</TooltipContent>
        </Tooltip>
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
