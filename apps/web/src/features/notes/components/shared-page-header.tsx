import type { ReactNode } from "react";

import { ForgeLogo } from "@/components/forge-logo";

interface SharedPageHeaderProps {
  children: ReactNode;
  aside?: ReactNode;
}

export function SharedPageHeader({ children, aside }: SharedPageHeaderProps) {
  return (
    <header className="border-b border-border bg-card/60">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <ForgeLogo />
          <span className="font-pixel text-base tracking-tight text-foreground">Forge</span>
          <span aria-hidden>/</span>
          {children}
        </div>
        {aside ? <span className="text-xs text-muted-foreground">{aside}</span> : null}
      </div>
    </header>
  );
}
