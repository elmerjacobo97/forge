"use client";

import { useState, useTransition } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Link01Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { disableShareAction, enableShareAction } from "../actions";
import type { Note } from "../types";

interface DocSharePopoverProps {
  doc: Note;
}

export function DocSharePopover({ doc }: DocSharePopoverProps) {
  const [isPending, startTransition] = useTransition();
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [shareState, setShareState] = useState<{
    shareToken: string | null;
    sharedAt: string | null;
  }>({
    shareToken: doc.shareToken,
    sharedAt: doc.sharedAt,
  });

  const isShared = Boolean(shareState.sharedAt && shareState.shareToken);
  const sharePath = shareState.shareToken ? `/s/${shareState.shareToken}` : "";

  function handleToggle(checked: boolean) {
    setConfirmRegenerate(false);
    startTransition(async () => {
      if (checked) {
        const result = await enableShareAction(doc.id);
        if (!result.ok) {
          toast.error(result.message);
          return;
        }
        setShareState({ shareToken: result.shareToken, sharedAt: result.sharedAt });
        toast.success("Public link enabled.");
      } else {
        const result = await disableShareAction(doc.id);
        if (!result.ok) {
          toast.error(result.message);
          return;
        }
        setShareState((prev) => ({ ...prev, sharedAt: null }));
        toast.success("Public link disabled.");
      }
    });
  }

  function handleRegenerate() {
    startTransition(async () => {
      const result = await enableShareAction(doc.id, { regenerate: true });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setShareState({ shareToken: result.shareToken, sharedAt: result.sharedAt });
      setConfirmRegenerate(false);
      toast.success("Share link regenerated. Previous link is now invalid.");
    });
  }

  async function handleCopy() {
    if (!sharePath) return;
    const url =
      typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : sharePath;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied.");
    } catch {
      toast.error("Could not copy link.");
    }
  }

  return (
    <Popover onOpenChange={(open) => !open && setConfirmRegenerate(false)}>
      <PopoverTrigger
        render={
          <Button
            size="sm"
            variant={isShared ? "secondary" : "outline"}
            className="h-8 gap-1.5 text-xs"
          />
        }
      >
        <HugeiconsIcon
          icon={Link01Icon}
          strokeWidth={2}
          className="size-3.5"
        />
        {isShared ? "Shared" : "Share"}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 space-y-3 p-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium">Public read-only link</p>
            <p className="text-[11px] text-muted-foreground">
              Anyone with the link can read and leave comments.
            </p>
          </div>
          <Switch
            checked={isShared}
            disabled={isPending}
            aria-label="Enable public share link"
            onCheckedChange={handleToggle}
          />
        </div>

        {isShared && sharePath ? (
          <div className="space-y-2.5 border-t border-border pt-3">
            <div className="flex items-center gap-1.5">
              <Input
                readOnly
                value={sharePath}
                aria-label="Public share URL"
                className="h-8 font-mono text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 shrink-0 px-2.5"
                onClick={handleCopy}
                aria-label="Copy share link"
              >
                <HugeiconsIcon
                  icon={Copy01Icon}
                  strokeWidth={2}
                  className="size-3.5"
                />
                Copy
              </Button>
            </div>

            {confirmRegenerate ? (
              <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-2.5">
                <p className="text-[11px] text-muted-foreground">
                  Regenerating immediately invalidates the current link.
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    disabled={isPending}
                    onClick={() => setConfirmRegenerate(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    className="h-7 text-xs"
                    disabled={isPending}
                    onClick={handleRegenerate}
                  >
                    Confirm regenerate
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <a
                  href={sharePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-primary underline underline-offset-4 hover:opacity-80"
                >
                  Open public view
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-[11px] text-muted-foreground"
                  disabled={isPending}
                  onClick={() => setConfirmRegenerate(true)}
                >
                  <HugeiconsIcon
                    icon={RefreshIcon}
                    strokeWidth={2}
                    className="size-3"
                  />
                  Regenerate link
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
