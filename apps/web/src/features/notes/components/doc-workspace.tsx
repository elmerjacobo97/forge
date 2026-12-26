"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { format } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  Link01Icon,
  Message01Icon,
  SidebarLeft01Icon,
} from "@hugeicons/core-free-icons";

import { ActionsMenuTrigger } from "@/components/actions-menu-trigger";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { useDocDraft } from "../hooks/use-doc-draft";
import type { DocComment, Note, NoteProject } from "../types";
import { extractHeadings } from "../utils/extract-headings";
import { DocActionDialogs, DocActionItems, type DocAction } from "./doc-actions";
import { DocCommentsPanel } from "./doc-comments-panel";
import { DocConflictAlert } from "./doc-conflict-alert";
import { DocEditor, DOC_EDITOR_MODES, type DocEditorMode } from "./doc-editor";
import { DocMetaBadges } from "./doc-meta-badges";
import { DocMetaFields } from "./doc-meta-fields";

interface DocWorkspaceProps {
  doc: Note;
  comments: DocComment[];
  projects: NoteProject[];
  lockedProjectId?: string;
  onBackToList?: () => void;
  isListHidden?: boolean;
  onToggleList?: () => void;
  onEditStart?: () => void;
  isBeingDeleted?: boolean;
  onDeletingChange: (docId: string, isDeleting: boolean) => void;
}

export function DocWorkspace({
  doc,
  comments,
  projects,
  lockedProjectId,
  onBackToList,
  isListHidden = false,
  onToggleList,
  onEditStart,
  isBeingDeleted,
  onDeletingChange,
}: DocWorkspaceProps) {
  const [mode, setMode] = useState<DocEditorMode>("view");
  const { draft, values, updateDraft, isDirty, isSaving, hasConflict, save, keepMine, loadLatest } =
    useDocDraft(doc, { isBeingDeleted });
  const openCommentCount = comments.filter((comment) => comment.resolvedAt === null).length;
  const [isCommentsOpen, setIsCommentsOpen] = useState(openCommentCount > 0);
  const [action, setAction] = useState<DocAction | null>(null);
  const visibleHeadings = useMemo(
    () => (mode === "view" || mode === "split" ? extractHeadings(draft.content) : []),
    [mode, draft.content],
  );

  function handleModeChange(nextMode: DocEditorMode) {
    setMode(nextMode);
    if (nextMode !== "view") onEditStart?.();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "s") return;
    event.preventDefault();
    void save();
  }

  const projectName = projects.find((p) => p.id === values.projectId)?.name;

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card"
      onKeyDown={handleKeyDown}
    >
      <header className="flex flex-col gap-3 border-b border-border px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 basis-full items-center gap-2 sm:basis-64">
            {onBackToList ? (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="lg:hidden"
                aria-label="Back to docs list"
                onClick={onBackToList}
              >
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  strokeWidth={2}
                  className="size-4"
                />
              </Button>
            ) : null}

            {onToggleList ? (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="hidden text-muted-foreground lg:inline-flex"
                aria-label={isListHidden ? "Show docs list" : "Hide docs list"}
                aria-pressed={isListHidden}
                onClick={onToggleList}
              >
                <HugeiconsIcon
                  icon={SidebarLeft01Icon}
                  strokeWidth={2}
                  className="size-4"
                />
              </Button>
            ) : null}

            {mode === "view" ? (
              <h2 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight">
                {draft.title}
              </h2>
            ) : (
              <Input
                value={draft.title}
                onChange={(event) => updateDraft({ title: event.target.value })}
                aria-label="Document title"
                className="h-8 min-w-0 flex-1 text-sm font-semibold"
              />
            )}

            {mode !== "view" || isDirty ? (
              <Button
                type="button"
                size="sm"
                className="text-xs"
                disabled={!isDirty || isSaving || hasConflict}
                onClick={() => void save()}
              >
                {isSaving ? (
                  <Spinner
                    data-icon="inline-start"
                    aria-hidden
                  />
                ) : null}
                Save
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToggleGroup
              aria-label="Editor mode"
              variant="outline"
              size="sm"
              spacing={0}
              value={[mode]}
              onValueChange={([nextMode]) => {
                if (nextMode) handleModeChange(nextMode as DocEditorMode);
              }}
            >
              {DOC_EDITOR_MODES.map((item) => (
                <ToggleGroupItem
                  key={item}
                  value={item}
                  className={cn(
                    "text-xs text-muted-foreground capitalize aria-pressed:text-foreground",
                    // Side by side needs width, so phones end the group at Markdown.
                    item === "split" && "max-md:hidden",
                    item === "markdown" && "max-md:rounded-r-md!",
                  )}
                >
                  {item}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            <Button
              type="button"
              size="sm"
              variant={isCommentsOpen ? "secondary" : "outline"}
              className="text-xs"
              aria-expanded={isCommentsOpen}
              onClick={() => setIsCommentsOpen((open) => !open)}
            >
              <HugeiconsIcon
                icon={Message01Icon}
                strokeWidth={2}
                className="size-3.5"
              />
              <span className="sr-only sm:not-sr-only">Comments</span>
              {openCommentCount > 0 ? (
                <Badge className="h-4 px-1.5 font-mono text-[10px]">{openCommentCount}</Badge>
              ) : null}
            </Button>

            <DropdownMenu>
              <ActionsMenuTrigger label={`Actions for ${doc.title}`} />
              <DropdownMenuContent align="end">
                <DocActionItems
                  Item={DropdownMenuItem}
                  Separator={DropdownMenuSeparator}
                  onAction={setAction}
                />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {mode === "view" ? (
            <>
              <DocMetaBadges
                kind={values.kind}
                status={values.status}
                projectName={projectName}
              />
              {doc.sharedAt && doc.shareToken ? (
                <Badge variant="secondary">
                  <HugeiconsIcon
                    icon={Link01Icon}
                    strokeWidth={2}
                  />
                  Shared
                </Badge>
              ) : null}
              {values.tags.length > 0 ? (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {values.tags.map((tag) => `#${tag}`).join(" ")}
                </span>
              ) : null}
              <span className="ml-auto text-[11px] text-muted-foreground">
                Updated {format(new Date(doc.updatedAt), "MMM d, yyyy")}
              </span>
            </>
          ) : (
            <DocMetaFields
              draft={draft}
              projects={projects}
              isProjectLocked={lockedProjectId !== undefined}
              onChange={updateDraft}
            />
          )}
        </div>
      </header>

      {hasConflict ? (
        <DocConflictAlert
          onKeepMine={keepMine}
          onLoadLatest={loadLatest}
        />
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <DocEditor
            mode={mode}
            content={draft.content}
            onChange={(content) => updateDraft({ content })}
            showToc={!isCommentsOpen}
          />
        </div>
        {isCommentsOpen ? (
          <DocCommentsPanel
            comments={comments}
            headings={visibleHeadings}
            projectId={doc.projectId}
            shareToken={doc.shareToken}
          />
        ) : null}
      </div>

      <DocActionDialogs
        doc={doc}
        action={action}
        onClose={() => setAction(null)}
        onDeletingChange={(isDeleting) => onDeletingChange(doc.id, isDeleting)}
      />
    </div>
  );
}
