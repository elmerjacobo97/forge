"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Logout01Icon, Settings01Icon, User03Icon } from "@hugeicons/core-free-icons";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavUserProps {
  user: {
    name: string;
    email: string;
    avatarUrl?: string | null;
  };
  pending?: boolean;
  onSignOut: () => void;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "F";
  if (!last || parts.length === 1) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

export function NavUser({ user, pending = false, onSignOut }: NavUserProps) {
  const label = initials(user.name);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-full p-0"
            aria-label={`Account menu for ${user.name}`}
          />
        }
      >
        <Avatar className="size-7 rounded-full">
          {user.avatarUrl ? (
            <AvatarImage
              src={user.avatarUrl}
              alt={user.name}
            />
          ) : null}
          <AvatarFallback className="text-xs">{label}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-56"
        align="end"
        sideOffset={8}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal">
            <div className="flex items-center gap-2.5 py-0.5">
              <Avatar className="size-8 rounded-full">
                {user.avatarUrl ? (
                  <AvatarImage
                    src={user.avatarUrl}
                    alt=""
                  />
                ) : null}
                <AvatarFallback className="text-xs">{label}</AvatarFallback>
              </Avatar>
              <div className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate text-sm font-medium text-foreground">{user.name}</span>
                <span className="truncate font-mono text-[11px] text-muted-foreground">
                  {user.email}
                </span>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href="/profile" />}>
            <HugeiconsIcon
              icon={User03Icon}
              strokeWidth={2}
            />
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href="/settings" />}>
            <HugeiconsIcon
              icon={Settings01Icon}
              strokeWidth={2}
            />
            Settings
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={onSignOut}
          disabled={pending}
        >
          <HugeiconsIcon
            icon={Logout01Icon}
            strokeWidth={2}
          />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
