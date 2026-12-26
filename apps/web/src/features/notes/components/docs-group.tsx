import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  CircleDashedIcon,
  Link01Icon,
  Note01Icon,
  ViewIcon,
} from "@hugeicons/core-free-icons";

import { ActionsMenuTrigger } from "@/components/actions-menu-trigger";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { DocStatus, DocSummary } from "../types";
import type { DocGroup } from "../utils/doc-groups";
import { DOC_STATUS_LABELS } from "../utils/doc-meta";
import { DocActionDialogs, DocActionItems, type DocAction } from "./doc-actions";

const STATUS_ICONS: Record<DocStatus, typeof ViewIcon> = {
  draft: CircleDashedIcon,
  in_review: ViewIcon,
  approved: CheckmarkCircle02Icon,
};

interface DocRowProps {
  doc: DocSummary;
  isSelected: boolean;
  onSelect: (docId: string) => void;
  onDeletingChange: (docId: string, isDeleting: boolean) => void;
}

function DocRow({ doc, isSelected, onSelect, onDeletingChange }: DocRowProps) {
  const [action, setAction] = useState<DocAction | null>(null);
  const isShared = Boolean(doc.sharedAt && doc.shareToken);
  const details = [doc.status ? DOC_STATUS_LABELS[doc.status] : null, isShared ? "Shared" : null]
    .filter(Boolean)
    .join(", ");
  const label = details ? `${doc.title} (${details})` : doc.title;

  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={
          <div
            className={cn(
              "flex items-center rounded-md transition-colors",
              isSelected ? "bg-accent font-medium text-accent-foreground" : "hover:bg-accent/50",
            )}
          />
        }
      >
        <button
          type="button"
          onClick={() => onSelect(doc.id)}
          title={label}
          aria-label={label}
          aria-current={isSelected ? "true" : undefined}
          className={cn(
            "flex h-10 min-w-0 flex-1 items-center gap-2 pr-1 pl-6 text-left text-sm lg:h-8 lg:text-xs",
          )}
        >
          <HugeiconsIcon
            icon={doc.status ? STATUS_ICONS[doc.status] : Note01Icon}
            strokeWidth={2}
            className="size-3.5 shrink-0 text-muted-foreground"
          />
          <span className="min-w-0 flex-1 truncate">{doc.title}</span>
          {isShared ? (
            <HugeiconsIcon
              icon={Link01Icon}
              strokeWidth={2}
              className="size-3 shrink-0 text-muted-foreground"
            />
          ) : null}
        </button>
        <DropdownMenu>
          <ActionsMenuTrigger
            label={`Actions for ${doc.title}`}
            className="mr-0.5 lg:size-7"
          />
          <DropdownMenuContent align="end">
            <DocActionItems
              Item={DropdownMenuItem}
              Separator={DropdownMenuSeparator}
              onAction={setAction}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <DocActionItems
          Item={ContextMenuItem}
          Separator={ContextMenuSeparator}
          onAction={setAction}
        />
      </ContextMenuContent>
      <DocActionDialogs
        doc={doc}
        action={action}
        onClose={() => setAction(null)}
        onDeletingChange={(isDeleting) => onDeletingChange(doc.id, isDeleting)}
      />
    </ContextMenu>
  );
}

interface DocsGroupProps {
  group: DocGroup;
  selectedDocId: string | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSelectDoc: (docId: string) => void;
  onDeletingChange: (docId: string, isDeleting: boolean) => void;
}

export function DocsGroup({
  group,
  selectedDocId,
  isOpen,
  onOpenChange,
  onSelectDoc,
  onDeletingChange,
}: DocsGroupProps) {
  return (
    <Collapsible
      open={isOpen}
      onOpenChange={onOpenChange}
      render={<section aria-label={group.label} />}
    >
      <CollapsibleTrigger className="group flex h-10 w-full items-center gap-2 rounded-md px-1.5 text-left text-sm font-medium transition-colors hover:bg-accent/50 lg:h-8 lg:text-xs">
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          strokeWidth={2}
          className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-90"
        />
        <span className="min-w-0 flex-1 truncate">{group.label}</span>
        <span className="font-mono text-[11px] font-normal text-muted-foreground">
          {group.docs.length}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex flex-col gap-px pb-1.5">
          {group.docs.map((doc) => (
            <li key={doc.id}>
              <DocRow
                doc={doc}
                isSelected={doc.id === selectedDocId}
                onSelect={onSelectDoc}
                onDeletingChange={onDeletingChange}
              />
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
