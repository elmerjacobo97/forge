import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useCopy } from "@/lib/hooks/use-copy";

/** Text to paste in TikTok, shown and copied exactly as it was written. */
export function CopyField({ label, text }: { label: string; text: string }) {
  const { copied, copy } = useCopy();

  async function handleCopy() {
    if (await copy(text)) toast.success(`${label} copied.`);
    else toast.error(`Could not copy the ${label.toLowerCase()}.`);
  }

  return (
    <section className="rounded-lg border border-border">
      <div className="flex items-center justify-between gap-2 border-b border-border py-1.5 pr-1.5 pl-3">
        <h3 className="text-xs font-medium text-muted-foreground">{label}</h3>
        <Button
          size="sm"
          variant="outline"
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={() => void handleCopy()}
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
