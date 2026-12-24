import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

import { LinkButton } from "@/components/link-button";

interface BackLinkProps {
  href: string;
  label: string;
}

/** Goes to the parent page. Every inner page shows it to the left of its title. */
export function BackLink({ href, label }: BackLinkProps) {
  return (
    <LinkButton
      href={href}
      size="icon-sm"
      variant="outline"
      className="shrink-0"
      aria-label={label}
      title={label}
    >
      <HugeiconsIcon
        icon={ArrowLeft01Icon}
        strokeWidth={2}
        className="size-4"
      />
    </LinkButton>
  );
}
