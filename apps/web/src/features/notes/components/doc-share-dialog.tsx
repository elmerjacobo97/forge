"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { disableShareAction, enableShareAction } from "../actions";
import type { DocSummary } from "../types";
import { ShareSettings } from "./share-popover";

export function DocShareDialog({ doc, onClose }: { doc: DocSummary; onClose: () => void }) {
  const [isPending, startTransition] = useTransition();
  const sharePath = doc.sharedAt && doc.shareToken ? `/s/${doc.shareToken}` : null;
  const access = doc.commentsEnabled ? "read and leave comments" : "read";

  function handleCommentsToggle(commentsEnabled: boolean) {
    startTransition(async () => {
      const result = await enableShareAction(doc.id, { commentsEnabled });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(commentsEnabled ? "Comments turned on." : "Comments turned off.");
    });
  }

  return (
    <Dialog
      open
      onOpenChange={onClose}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share doc</DialogTitle>
          <DialogDescription className="wrap-anywhere">{doc.title}</DialogDescription>
        </DialogHeader>
        <ShareSettings
          sharePath={sharePath}
          title="Public read-only link"
          description={`Anyone with the link can ${access}.${
            doc.projectId ? " The doc also appears on its project link." : ""
          }`}
          onEnable={(options) => enableShareAction(doc.id, options)}
          onDisable={() => disableShareAction(doc.id)}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium">Comments</p>
              <p className="text-[11px] text-muted-foreground">
                When off, readers do not see them. You keep the ones you have.
              </p>
            </div>
            <Switch
              checked={doc.commentsEnabled}
              disabled={isPending}
              aria-label="Allow comments"
              onCheckedChange={handleCommentsToggle}
            />
          </div>
        </ShareSettings>
      </DialogContent>
    </Dialog>
  );
}
