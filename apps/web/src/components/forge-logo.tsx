import { HugeiconsIcon } from "@hugeicons/react";
import { HammerIcon } from "@hugeicons/core-free-icons";

export function ForgeLogo() {
  return (
    <div
      aria-hidden
      className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
    >
      <HugeiconsIcon
        icon={HammerIcon}
        strokeWidth={2}
        className="size-4"
      />
    </div>
  );
}
