import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { useCopyWithToast } from "../hooks/use-copy-with-toast";

/** Text to paste in TikTok, shown and copied exactly as it was written. */
export function CopyField({ label, text }: { label: string; text: string }) {
  const { copied, copyWithToast } = useCopyWithToast();

  return (
    <section className="rounded-lg border border-border">
      <div className="flex items-center justify-between gap-2 border-b border-border py-1.5 pr-1.5 pl-3">
        <h3 className="text-xs font-medium text-muted-foreground">{label}</h3>
        <Button
          size="sm"
          variant="outline"
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={() => void copyWithToast(label, text)}
        >
          <HugeiconsIcon
            icon={copied ? Tick02Icon : Copy01Icon}
            strokeWidth={2}
          />
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="px-3 py-2.5 text-sm wrap-anywhere whitespace-pre-wrap">{text}</p>
    </section>
  );
}
