"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { tagsFromString } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { updateNoteAction } from "../actions";
import { NO_PROJECT, NO_STATUS } from "../schemas/note-schema";
import {
  DOC_KINDS,
  DOC_STATUSES,
  type DocComment,
  type DocKind,
  type DocStatus,
  type Note,
  type NoteProject,
} from "../types";
import { DOC_KIND_LABELS, DOC_STATUS_LABELS } from "../utils/doc-meta";
import { projectIdFromValue } from "../utils/note-form";
import { DeleteNoteDialog } from "./delete-note-dialog";
import { DocCommentsPanel } from "./doc-comments-panel";
import { DocEditor, type DocEditorMode } from "./doc-editor";
import { DocMetaBadges } from "./doc-meta-badges";
import { DocSharePopover } from "./doc-share-popover";

interface DocWorkspaceProps {
  doc: Note;
  comments: DocComment[];
  projects: NoteProject[];
  lockedProjectId?: string;
  onBackToList?: () => void;
}

export function DocWorkspace({
  doc,
  comments,
  projects,
  lockedProjectId,
  onBackToList,
}: DocWorkspaceProps) {
  const [prevDoc, setPrevDoc] = useState(doc);
  const [mode, setMode] = useState<DocEditorMode>("view");
  const [title, setTitle] = useState(doc.title);
  const [content, setContent] = useState(doc.content);
  const [kind, setKind] = useState<DocKind>(doc.kind);
  const [status, setStatus] = useState<string>(doc.status ?? NO_STATUS);
  const [projectId, setProjectId] = useState<string>(doc.projectId ?? NO_PROJECT);
  const [tagsString, setTagsString] = useState(doc.tags.join(", "));
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isSaving, startSaving] = useTransition();

  if (doc !== prevDoc) {
    const wasDirty =
      title.trim() !== prevDoc.title ||
      content !== prevDoc.content ||
      kind !== prevDoc.kind ||
      (status === NO_STATUS ? null : status) !== prevDoc.status ||
      projectIdFromValue(projectId) !== prevDoc.projectId ||
      tagsFromString(tagsString).join(", ") !== prevDoc.tags.join(", ");

    setPrevDoc(doc);
    if (!wasDirty) {
      setTitle(doc.title);
      setContent(doc.content);
      setKind(doc.kind);
      setStatus(doc.status ?? NO_STATUS);
      setProjectId(doc.projectId ?? NO_PROJECT);
      setTagsString(doc.tags.join(", "));
    }
  }

  const normalizedTitle = title.trim();
  const normalizedTags = tagsFromString(tagsString);
  const isDirty =
    normalizedTitle !== doc.title ||
    content !== doc.content ||
    kind !== doc.kind ||
    (status === NO_STATUS ? null : status) !== doc.status ||
    projectIdFromValue(projectId) !== doc.projectId ||
    normalizedTags.join(", ") !== doc.tags.join(", ");

  function handleKindChange(nextKind: DocKind) {
    setKind(nextKind);
    if (nextKind === "spec" && status === NO_STATUS) {
      setStatus("draft");
    }
  }

  function handleSave() {
    startSaving(async () => {
      const nextStatus: DocStatus | null =
        status === NO_STATUS ? null : (status as DocStatus);
      const nextTitle = title.trim();
      const nextTags = tagsFromString(tagsString);
      const result = await updateNoteAction(
        doc.id,
        {
          title: nextTitle,
          content,
          tags: nextTags,
          projectId: lockedProjectId ?? projectIdFromValue(projectId),
          kind,
          status: nextStatus,
        },
        doc.projectId,
      );

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      setTitle(nextTitle);
      setTagsString(nextTags.join(", "));
      toast.success("Doc saved.");
    });
  }

  const projectName = projects.find((p) => p.id === (lockedProjectId ?? doc.projectId))?.name;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
      <header className="flex flex-col gap-3 border-b border-border px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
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

            {mode === "view" ? (
              <h2 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight">
                {title}
              </h2>
            ) : (
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                aria-label="Document title"
                className="h-8 min-w-0 flex-1 text-sm font-semibold"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Editor mode"
              className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5"
            >
              {(["view", "edit", "split"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setMode(item)}
                  aria-pressed={mode === item}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors",
                    mode === item
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item}
                </button>
              ))}
            </div>

            {isDirty || mode !== "view" ? (
              <Button
                type="button"
                size="sm"
                className="h-8 text-xs"
                disabled={isSaving || !isDirty}
                onClick={handleSave}
              >
                {isSaving ? "Saving…" : "Save"}
              </Button>
            ) : null}

            <DocSharePopover doc={doc} />

            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="size-8 text-muted-foreground hover:text-destructive"
              aria-label={`Delete ${doc.title}`}
              onClick={() => setIsDeleteOpen(true)}
            >
              <HugeiconsIcon
                icon={Delete02Icon}
                strokeWidth={2}
                className="size-4"
              />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {mode === "view" ? (
            <>
              <DocMetaBadges
                kind={kind}
                status={status === NO_STATUS ? null : (status as DocStatus)}
                projectName={projectName}
              />
              {doc.tags.length > 0 ? (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {doc.tags.map((tag) => `#${tag}`).join(" ")}
                </span>
              ) : null}
              <span className="ml-auto text-[11px] text-muted-foreground">
                Updated {format(new Date(doc.updatedAt), "MMM d, yyyy")}
              </span>
            </>
          ) : (
            <>
              <Select
                value={kind}
                items={DOC_KINDS.map((k) => ({ value: k, label: DOC_KIND_LABELS[k] }))}
                onValueChange={(value) => value && handleKindChange(value as DocKind)}
              >
                <SelectTrigger
                  className="h-7 w-28 text-xs"
                  aria-label="Document type"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOC_KINDS.map((k) => (
                    <SelectItem
                      key={k}
                      value={k}
                    >
                      {DOC_KIND_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={status}
                items={[
                  { value: NO_STATUS, label: "No status" },
                  ...DOC_STATUSES.map((s) => ({ value: s, label: DOC_STATUS_LABELS[s] })),
                ]}
                onValueChange={(value) => setStatus(value ?? NO_STATUS)}
              >
                <SelectTrigger
                  className="h-7 w-32 text-xs"
                  aria-label="Document status"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_STATUS}>No status</SelectItem>
                  {DOC_STATUSES.map((s) => (
                    <SelectItem
                      key={s}
                      value={s}
                    >
                      {DOC_STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {!lockedProjectId ? (
                <Select
                  value={projectId}
                  items={[
                    { value: NO_PROJECT, label: "Personal" },
                    ...projects.map((p) => ({ value: p.id, label: p.name })),
                  ]}
                  onValueChange={(value) => setProjectId(value ?? NO_PROJECT)}
                >
                  <SelectTrigger
                    className="h-7 w-36 text-xs"
                    aria-label="Document project"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_PROJECT}>Personal</SelectItem>
                    {projects.map((p) => (
                      <SelectItem
                        key={p.id}
                        value={p.id}
                      >
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}

              <Input
                value={tagsString}
                onChange={(event) => setTagsString(event.target.value)}
                aria-label="Document tags"
                placeholder="tags, comma, separated"
                className="h-7 w-48 font-mono text-xs"
              />
            </>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <DocEditor
          mode={mode}
          content={content}
          onChange={setContent}
        />
        <DocCommentsPanel
          comments={comments}
          projectId={doc.projectId}
          shareToken={doc.shareToken}
        />
      </div>

      {isDeleteOpen ? (
        <DeleteNoteDialog
          note={doc}
          isOpen
          onOpenChange={setIsDeleteOpen}
        />
      ) : null}
    </div>
  );
}
