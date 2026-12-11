"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Delete02Icon,
  LinkSquare02Icon,
  MoreHorizontalIcon,
  PencilEdit01Icon,
} from "@hugeicons/core-free-icons";
import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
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
      className="group transition-colors hover:ring-foreground/20"
    >
      <CardHeader className="flex items-start justify-between gap-2">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="capitalize rounded-md"
            >
              {resource.category}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {format(new Date(resource.createdAt), "MMM d, yyyy")}
            </span>
          </div>
          <CardTitle className="font-heading text-base font-medium leading-snug">
            {resource.title}
          </CardTitle>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon-sm"
                variant="ghost"
                className="text-muted-foreground"
                aria-label={`Actions for ${resource.title}`}
              />
            }
          >
            <HugeiconsIcon
              icon={MoreHorizontalIcon}
              strokeWidth={2}
              className="size-3.5"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
              <HugeiconsIcon
                icon={PencilEdit01Icon}
                strokeWidth={2}
                className="size-3.5"
              />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setIsDeleteOpen(true)}
            >
              <HugeiconsIcon
                icon={Delete02Icon}
                strokeWidth={2}
                className="size-3.5"
              />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>

      <CardContent className="flex-1 space-y-3">
        <CardDescription>{resource.description}</CardDescription>
        <div className="flex flex-wrap gap-1.5">
          {resource.tags.map((t) => (
            <Badge
              key={t}
              variant="secondary"
              className="text-xs font-mono rounded-md"
            >
              #{t}
            </Badge>
          ))}
        </div>
      </CardContent>

      <CardFooter className="border-t">
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => window.open(resource.url, "_blank")}
        >
          Open
          <HugeiconsIcon
            icon={LinkSquare02Icon}
            strokeWidth={2}
            className="size-3.5"
          />
        </Button>
      </CardFooter>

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
