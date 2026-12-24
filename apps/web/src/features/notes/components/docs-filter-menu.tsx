import { useId } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { NoteFilters } from "../schemas/note-filters";
import { DOC_KINDS, DOC_STATUSES, type NoteProject } from "../types";
import {
  countActiveDocFilters,
  DOC_KIND_LABELS,
  DOC_STATUS_LABELS,
  EMPTY_DOC_FILTERS,
} from "../utils/doc-meta";

const KIND_OPTIONS = [
  { value: "all", label: "All types" },
  ...DOC_KINDS.map((kind) => ({ value: kind, label: DOC_KIND_LABELS[kind] })),
];
const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  ...DOC_STATUSES.map((status) => ({ value: status, label: DOC_STATUS_LABELS[status] })),
];

interface FilterSelectProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function FilterSelect({ label, value, options, onChange }: FilterSelectProps) {
  const id = useId();
  return (
    <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-2">
      <Label
        htmlFor={id}
        className="text-xs text-muted-foreground"
      >
        {label}
      </Label>
      <Select
        value={value}
        items={options}
        onValueChange={(next) => next && onChange(next)}
      >
        <SelectTrigger
          id={id}
          size="sm"
          className="w-full text-xs"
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

interface DocsFilterMenuProps {
  filters: NoteFilters;
  tags: string[];
  projects: NoteProject[];
  lockedProjectId?: string;
  onChange: (patch: Partial<NoteFilters>) => void;
}

export function DocsFilterMenu({
  filters,
  tags,
  projects,
  lockedProjectId,
  onChange,
}: DocsFilterMenuProps) {
  const activeCount = countActiveDocFilters(filters, lockedProjectId);

  return (
    <div className="flex items-center justify-between gap-2">
      <Popover>
        <PopoverTrigger
          render={
            <Button
              size="sm"
              variant={activeCount > 0 ? "secondary" : "ghost"}
            />
          }
        >
          <HugeiconsIcon
            icon={FilterHorizontalIcon}
            strokeWidth={2}
            className="size-3.5"
          />
          {activeCount > 0 ? `Filters (${activeCount})` : "Filters"}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="gap-2.5 p-3"
        >
          <FilterSelect
            label="Type"
            value={filters.kind}
            options={KIND_OPTIONS}
            onChange={(kind) => onChange({ kind: kind as NoteFilters["kind"] })}
          />
          <FilterSelect
            label="Status"
            value={filters.status}
            options={STATUS_OPTIONS}
            onChange={(status) => onChange({ status: status as NoteFilters["status"] })}
          />
          {lockedProjectId ? null : (
            <FilterSelect
              label="Project"
              value={filters.project}
              options={[
                { value: "all", label: "All projects" },
                ...projects.map(({ id, name }) => ({ value: id, label: name })),
              ]}
              onChange={(project) => onChange({ project })}
            />
          )}
          <FilterSelect
            label="Tag"
            value={filters.tag}
            options={[
              { value: "all", label: "All tags" },
              ...tags.map((tag) => ({ value: tag, label: `#${tag}` })),
            ]}
            onChange={(tag) => onChange({ tag })}
          />
        </PopoverContent>
      </Popover>
      {activeCount > 0 ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            onChange({
              ...EMPTY_DOC_FILTERS,
              ...(lockedProjectId ? { project: lockedProjectId } : {}),
            })
          }
        >
          Clear
        </Button>
      ) : null}
    </div>
  );
}
