"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { tools } from "@/lib/tools";

function isToolActive(path: string, activePath: string) {
  return activePath === path || activePath.startsWith(`${path}/`);
}

interface NavMainProps {
  activePath: string;
}

export function NavMain({ activePath }: NavMainProps) {
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>
          {tools.map((tool) => (
            <SidebarMenuItem key={tool.id}>
              <SidebarMenuButton
                isActive={isToolActive(tool.path, activePath)}
                tooltip={tool.name}
                render={
                  <Link
                    href={tool.path}
                    onClick={() => setOpenMobile(false)}
                  />
                }
              >
                <HugeiconsIcon
                  icon={tool.icon}
                  strokeWidth={2}
                />
                <span>{tool.name}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
