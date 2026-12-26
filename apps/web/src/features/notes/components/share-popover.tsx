"use client";

import { useState, useTransition, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Link01Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

type ShareChange = { ok: true } | { ok: false; message: string };

/** Renders only inside the open popover, so the browser origin is always available. */
function ShareLinkField({ sharePath }: { sharePath: string }) {
  const shareUrl = `${window.location.origin}${sharePath}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Share link copied.");
    } catch {
      toast.error("Could not copy link.");
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <Input
        readOnly
        value={shareUrl}
        aria-label="Public share URL"
        className="h-8 font-mono text-xs"
        onFocus={(event) => event.currentTarget.select()}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="shrink-0"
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
  );
}

interface ShareSettingsProps {
  /** Null while sharing is off. Always the saved value, so every open tab agrees. */
  sharePath: string | null;
  title: string;
  description: string;
  onEnable: (options?: { regenerate: boolean }) => Promise<ShareChange>;
  onDisable: () => Promise<ShareChange>;
  /** Extra settings, shown only while sharing is on. */
  children?: ReactNode;
}

/** Mounted only while its popover or dialog is open, so a pending confirmation resets on close. */
export function ShareSettings({
  sharePath,
  title,
  description,
  onEnable,
  onDisable,
  children,
}: ShareSettingsProps) {
  const [isPending, startTransition] = useTransition();
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const isShared = sharePath !== null;

  function applyChange(change: () => Promise<ShareChange>, successMessage: string) {
    startTransition(async () => {
      const result = await change();
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setConfirmRegenerate(false);
      toast.success(successMessage);
    });
  }

  function handleToggle(checked: boolean) {
    if (checked) applyChange(() => onEnable(), "Public link enabled.");
    else applyChange(onDisable, "Public link disabled.");
  }

  function handleRegenerate() {
    applyChange(
      () => onEnable({ regenerate: true }),
      "Share link regenerated. Previous link is now invalid.",
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium">{title}</p>
          <p className="text-[11px] text-muted-foreground">{description}</p>
        </div>
        <Switch
          checked={isShared}
          disabled={isPending}
          aria-label="Enable public share link"
          onCheckedChange={handleToggle}
        />
      </div>

      {isShared ? (
        <div className="space-y-2.5 border-t border-border pt-3">
          <ShareLinkField sharePath={sharePath} />

          {children}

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
                  disabled={isPending}
                  onClick={() => setConfirmRegenerate(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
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
                className="text-xs text-muted-foreground"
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
    </>
  );
}

export function SharePopover({
  triggerLabel,
  ...settings
}: ShareSettingsProps & { triggerLabel: string }) {
  const isShared = settings.sharePath !== null;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            size="sm"
            variant={isShared ? "secondary" : "outline"}
            className="text-xs"
          />
        }
      >
        <HugeiconsIcon
          icon={Link01Icon}
          strokeWidth={2}
          className="size-3.5"
        />
        {triggerLabel}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 gap-3"
      >
        <ShareSettings {...settings} />
      </PopoverContent>
    </Popover>
  );
}
