import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NO_PROJECT, NO_STATUS } from "../schemas/note-schema";
import { DOC_KINDS, DOC_STATUSES, type DocKind, type NoteProject } from "../types";
import type { DocDraft } from "../utils/doc-draft";
import { DOC_KIND_LABELS, DOC_STATUS_LABELS } from "../utils/doc-meta";

const KIND_OPTIONS = DOC_KINDS.map((kind) => ({ value: kind, label: DOC_KIND_LABELS[kind] }));
const STATUS_OPTIONS = [
  { value: NO_STATUS, label: "No status" },
  ...DOC_STATUSES.map((status) => ({ value: status, label: DOC_STATUS_LABELS[status] })),
];

interface MetaSelectProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function MetaSelect({ label, value, options, onChange }: MetaSelectProps) {
  return (
    <Select
      value={value}
      items={options}
      onValueChange={(next) => next && onChange(next)}
    >
      <SelectTrigger
        size="sm"
        className="w-full text-xs sm:w-36"
        aria-label={label}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

interface DocMetaFieldsProps {
  draft: DocDraft;
  projects: NoteProject[];
  isProjectLocked: boolean;
  onChange: (patch: Partial<DocDraft>) => void;
}

export function DocMetaFields({ draft, projects, isProjectLocked, onChange }: DocMetaFieldsProps) {
  function handleKindChange(kind: DocKind) {
    const needsStatus = kind === "spec" && draft.status === NO_STATUS;
    onChange(needsStatus ? { kind, status: "draft" } : { kind });
  }

  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      <MetaSelect
        label="Document type"
        value={draft.kind}
        options={KIND_OPTIONS}
        onChange={(kind) => handleKindChange(kind as DocKind)}
      />
      <MetaSelect
        label="Document status"
        value={draft.status}
        options={STATUS_OPTIONS}
        onChange={(status) => onChange({ status })}
      />
      {!isProjectLocked ? (
        <MetaSelect
          label="Document project"
          value={draft.projectId}
          options={[
            { value: NO_PROJECT, label: "Personal" },
            ...projects.map((project) => ({ value: project.id, label: project.name })),
          ]}
          onChange={(projectId) => onChange({ projectId })}
        />
      ) : null}
      <Input
        value={draft.tagsString}
        onChange={(event) => onChange({ tagsString: event.target.value })}
        aria-label="Document tags"
        placeholder="tags, comma, separated"
        className="h-8 min-w-0 font-mono text-xs sm:w-48"
      />
    </div>
  );
}
