"use client";

import type { ComponentType, ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, Link01Icon } from "@hugeicons/core-free-icons";

import type { DocSummary } from "../types";
import { DeleteNoteDialog } from "./delete-note-dialog";
import { DocShareDialog } from "./doc-share-dialog";

export type DocAction = "share" | "delete";

interface DocActionItemsProps {
  /** The item and separator of the menu that hosts them: dropdown or context menu. */
  Item: ComponentType<{
    variant?: "default" | "destructive";
    onClick?: () => void;
    children?: ReactNode;
  }>;
  Separator: ComponentType;
  onAction: (action: DocAction) => void;
}

export function DocActionItems({ Item, Separator, onAction }: DocActionItemsProps) {
  return (
    <>
      <Item onClick={() => onAction("share")}>
        <HugeiconsIcon
          icon={Link01Icon}
          strokeWidth={2}
        />
        Share
      </Item>
      <Separator />
      <Item
        variant="destructive"
        onClick={() => onAction("delete")}
      >
        <HugeiconsIcon
          icon={Delete02Icon}
          strokeWidth={2}
        />
        Delete
      </Item>
    </>
  );
}

interface DocActionDialogsProps {
  doc: DocSummary;
  action: DocAction | null;
  onClose: () => void;
  onDeletingChange: (isDeleting: boolean) => void;
}

export function DocActionDialogs({
  doc,
  action,
  onClose,
  onDeletingChange,
}: DocActionDialogsProps) {
  if (action === "share") {
    return (
      <DocShareDialog
        doc={doc}
        onClose={onClose}
      />
    );
  }
  if (action === "delete") {
    return (
      <DeleteNoteDialog
        note={doc}
        isOpen
        onOpenChange={onClose}
        onDeletingChange={onDeletingChange}
      />
    );
  }
  return null;
}
