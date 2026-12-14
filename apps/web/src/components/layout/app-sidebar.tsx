"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { HammerIcon } from "@hugeicons/core-free-icons";

import { NavMain } from "@/components/layout/nav-main";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

interface AppSidebarProps {
  activePath: string;
  version: string;
}

export function AppSidebar({ activePath, version }: AppSidebarProps) {
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Forge"
              render={
                <Link
                  href="/"
                  aria-label="Forge"
                  onClick={() => setOpenMobile(false)}
                />
              }
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <HugeiconsIcon
                  icon={HammerIcon}
                  strokeWidth={2}
                />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-pixel text-base tracking-wide">Forge</span>
                <span className="truncate font-mono text-[11px] text-muted-foreground">
                  dev toolkit
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain activePath={activePath} />
      </SidebarContent>
      <SidebarFooter>
        <span className="w-full px-2 text-center font-mono text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          v{version}
        </span>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
