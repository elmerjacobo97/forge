"use client";

import { useId, useState, useTransition, type ComponentProps } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createPostAction, updatePostAction } from "../actions";
import { POST_BLOG_STATUSES, POST_FORMATS, type Post, type PostFields } from "../types";
import { getPostChanges, toPostDraft, type PostDraft } from "../utils/post-draft";
import { POST_BLOG_STATUS_LABELS, POST_FORMAT_LABELS } from "../utils/post-meta";

const NO_FORMAT = "none";

const STATE_OPTIONS = [
  { value: "idea", label: "Idea" },
  { value: "scheduled", label: "Scheduled" },
];
const FORMAT_OPTIONS = [
  { value: NO_FORMAT, label: "No format" },
  ...POST_FORMATS.map((format) => ({ value: format, label: POST_FORMAT_LABELS[format] })),
];
const BLOG_OPTIONS = POST_BLOG_STATUSES.map((status) => ({
  value: status,
  label: POST_BLOG_STATUS_LABELS[status],
}));

type TextFieldName = Exclude<keyof PostDraft, "isScheduled">;

const DETAIL_FIELDS: { name: TextFieldName; label: string; maxLength: number }[] = [
  { name: "music", label: "Music", maxLength: 240 },
  { name: "keyword", label: "Keyword", maxLength: 240 },
  { name: "context", label: "Context", maxLength: 240 },
  { name: "pillar", label: "Pillar", maxLength: 80 },
  { name: "category", label: "Category", maxLength: 80 },
  { name: "goal", label: "Goal", maxLength: 80 },
];

const METRIC_FIELDS: { name: TextFieldName; label: string }[] = [
  { name: "views", label: "Views" },
  { name: "likes", label: "Likes" },
  { name: "comments", label: "Comments" },
  { name: "shares", label: "Shares" },
];

function TextField({ label, ...props }: { label: string } & ComponentProps<typeof Input>) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        {...props}
      />
    </div>
  );
}

function TextareaField({ label, ...props }: { label: string } & ComponentProps<typeof Textarea>) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        {...props}
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value}
        items={options}
        onValueChange={(next) => next && onChange(next)}
      >
        <SelectTrigger
          id={id}
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface PostFormProps {
  post: Post | null;
  /** Values to start from that are not saved yet, such as the day that was clicked. */
  preset: Partial<PostFields>;
  accounts: string[];
  onClose: () => void;
  onSaved: (post: Post) => void;
}

function PostForm({ post, preset, accounts, onClose, onSaved }: PostFormProps) {
  const accountsListId = useId();
  const [draft, setDraft] = useState(() => toPostDraft({ ...post, ...preset }));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  function change(patch: Partial<PostDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function textProps(name: TextFieldName) {
    return {
      value: draft[name],
      onChange: (event: { target: { value: string } }) => change({ [name]: event.target.value }),
    };
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const changes = getPostChanges(draft, post);
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }

    startSaving(async () => {
      const result = post
        ? await updatePostAction(post.id, changes)
        : await createPostAction(changes);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onSaved(result.post);
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="contents"
    >
      <div className="-mx-6 flex min-h-0 flex-col gap-4 overflow-y-auto px-6 py-1">
        <TextField
          label="Topic"
          placeholder="e.g. 5 Git commands I use every day"
          required
          minLength={2}
          maxLength={240}
          autoFocus={!post}
          {...textProps("title")}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="Account"
            placeholder="@account"
            required
            maxLength={80}
            list={accountsListId}
            {...textProps("account")}
          />
          <datalist id={accountsListId}>
            {accounts.map((account) => (
              <option
                key={account}
                value={account}
              />
            ))}
          </datalist>
          <SelectField
            label="Format"
            value={draft.format || NO_FORMAT}
            options={FORMAT_OPTIONS}
            onChange={(format) => change({ format: format === NO_FORMAT ? "" : format })}
          />
        </div>
        <div className="space-y-1.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SelectField
              label="State"
              value={draft.isScheduled ? "scheduled" : "idea"}
              options={STATE_OPTIONS}
              onChange={(state) => change({ isScheduled: state === "scheduled" })}
            />
            <TextField
              label="Date"
              type="date"
              required={draft.isScheduled}
              {...textProps("scheduledOn")}
            />
            <TextField
              label="Time (optional)"
              type="time"
              {...textProps("scheduledTime")}
            />
          </div>
          {draft.isScheduled ? (
            <p className="text-xs text-muted-foreground">
              It becomes Published on its own when the date passes.
            </p>
          ) : null}
        </div>
        <TextField
          label="TikTok title"
          maxLength={500}
          {...textProps("postTitle")}
        />
        <TextareaField
          label="Description"
          placeholder="Caption and hashtags, exactly as you will paste them"
          rows={6}
          maxLength={5000}
          {...textProps("caption")}
        />
        <TextareaField
          label="Pinned comment"
          rows={2}
          maxLength={1000}
          {...textProps("pinnedComment")}
        />

        <Collapsible>
          <CollapsibleTrigger
            render={
              <Button
                size="sm"
                variant="outline"
                className="group w-full justify-between"
              />
            }
          >
            More details
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              strokeWidth={2}
              className="transition-transform group-data-panel-open:rotate-180"
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-4 pt-4">
            <TextField
              label="File path"
              maxLength={1000}
              {...textProps("assetPath")}
            />
            <TextField
              label="Source URL"
              type="url"
              placeholder="https://"
              maxLength={2000}
              {...textProps("sourceUrl")}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {DETAIL_FIELDS.map(({ name, ...field }) => (
                <TextField
                  key={name}
                  {...field}
                  {...textProps(name)}
                />
              ))}
            </div>
            <SelectField
              label="Blog"
              value={draft.blogStatus}
              options={BLOG_OPTIONS}
              onChange={(blogStatus) => change({ blogStatus })}
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {METRIC_FIELDS.map(({ name, label }) => (
                <TextField
                  key={name}
                  label={label}
                  type="number"
                  min={0}
                  step={1}
                  {...textProps(name)}
                />
              ))}
            </div>
            <TextareaField
              label="Notes (Markdown)"
              rows={6}
              maxLength={50000}
              {...textProps("notes")}
            />
          </CollapsibleContent>
        </Collapsible>
      </div>

      <DialogFooter className="flex-row flex-wrap items-center justify-end">
        {error ? (
          <p
            role="alert"
            className="mr-auto text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
        <Button
          type="button"
          variant="outline"
          disabled={isSaving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
        >
          {isSaving ? "Saving..." : post ? "Save" : "Create post"}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface PostFormDialogProps extends Omit<PostFormProps, "onClose"> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PostFormDialog({ open, onOpenChange, ...formProps }: PostFormDialogProps) {
  const { post, onSaved } = formProps;

  return (
    <Dialog
      disablePointerDismissal
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90dvh] grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-4 overflow-hidden sm:max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle>{post ? "Edit post" : "New post"}</DialogTitle>
          <DialogDescription>Plan it, prepare the text, and copy it on the day.</DialogDescription>
        </DialogHeader>
        <PostForm
          {...formProps}
          onClose={() => onOpenChange(false)}
          onSaved={(saved) => {
            toast.success(post ? "Post saved." : "Post created.", {
              description: saved.scheduledOn ? undefined : "It has no date, so it is on the Board.",
            });
            onSaved(saved);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
