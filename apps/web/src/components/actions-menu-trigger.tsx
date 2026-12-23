import type { ComponentProps } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { MoreHorizontalIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/**
 * The "···" button that opens an item's actions. Place it at the top right of a card, or at
 * the end of a row. It stays visible so it can be found without hovering.
 */
export function ActionsMenuTrigger({
  label,
  className,
  ...props
}: { label: string } & Omit<ComponentProps<typeof Button>, "aria-label" | "children">) {
  return (
    <DropdownMenuTrigger
      render={
        <Button
          size="icon-sm"
          variant="ghost"
          className={cn("text-muted-foreground", className)}
          aria-label={label}
          {...props}
        />
      }
    >
      <HugeiconsIcon
        icon={MoreHorizontalIcon}
        strokeWidth={2}
      />
    </DropdownMenuTrigger>
  );
}
