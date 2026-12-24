"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, LinkSquare02Icon, PencilEdit01Icon } from "@hugeicons/core-free-icons";
import { format } from "date-fns";

import { ActionsMenuTrigger } from "@/components/actions-menu-trigger";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { DeleteResourceDialog } from "./delete-resource-dialog";
import { EditResourceDialog } from "./edit-resource-dialog";
import type { Resource } from "../types";

export function ResourceCard({ resource }: { resource: Resource }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <Card
      size="sm"
      className="relative gap-2 transition-colors data-[size=sm]:[--card-spacing:--spacing(3)] hover:ring-foreground/20"
    >
      <CardHeader>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="capitalize"
          >
            {resource.category}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {format(new Date(resource.createdAt), "MMM d, yyyy")}
          </span>
          <HugeiconsIcon
            icon={LinkSquare02Icon}
            strokeWidth={2}
            className="size-3.5 shrink-0 text-muted-foreground"
          />
        </div>
        <CardTitle className="line-clamp-2 leading-snug">
          {/* The ::after layer makes the whole card open the link. */}
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
          >
            {resource.title}
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </CardTitle>
        <CardAction className="relative z-10 -mt-1.5 -mr-1.5">
          <DropdownMenu>
            <ActionsMenuTrigger label={`Actions for ${resource.title}`} />
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
                <HugeiconsIcon
                  icon={PencilEdit01Icon}
                  strokeWidth={2}
                />
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setIsDeleteOpen(true)}
              >
                <HugeiconsIcon
                  icon={Delete02Icon}
                  strokeWidth={2}
                />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-2">
        <CardDescription className="line-clamp-2 text-xs">{resource.description}</CardDescription>
        {/* Tags that do not fit on the first line are hidden to keep the cards short. */}
        <div className="flex h-5 flex-wrap gap-1.5 overflow-hidden">
          {resource.tags.map((t) => (
            <Badge
              key={t}
              variant="secondary"
              className="font-mono"
            >
              #{t}
            </Badge>
          ))}
        </div>
      </CardContent>

      {isEditOpen ? (
        <EditResourceDialog
          resource={resource}
          isOpen
          onOpenChange={setIsEditOpen}
        />
      ) : null}

      {isDeleteOpen ? (
        <DeleteResourceDialog
          resource={resource}
          isOpen
          onOpenChange={setIsDeleteOpen}
        />
      ) : null}
    </Card>
  );
}
