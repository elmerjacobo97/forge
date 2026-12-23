import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";

import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupText } from "@/components/ui/button-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUrlSearch } from "@/lib/hooks/use-url-search";
import type { PostFilters } from "../schemas/post-filters";
import { POST_STATUSES } from "../types";
import { formatMonth, shiftMonth } from "../utils/dates";
import { POST_STATUS_LABELS } from "../utils/post-meta";

const STATUS_OPTIONS = [
  { value: "all", label: "All states" },
  ...POST_STATUSES.map((status) => ({ value: status, label: POST_STATUS_LABELS[status] })),
];

interface FilterSelectProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function FilterSelect({ label, value, options, onChange }: FilterSelectProps) {
  return (
    <Select
      value={value}
      items={options}
      onValueChange={(next) => next && onChange(next)}
    >
      <SelectTrigger
        size="sm"
        className="w-full sm:w-auto sm:min-w-36"
        aria-label={label}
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
  );
}

function MonthNavigation({
  month,
  currentMonth,
  onChange,
}: {
  month: string;
  currentMonth: string;
  onChange: (month: string) => void;
}) {
  return (
    <div className="col-span-2 flex flex-wrap items-center gap-2">
      <ButtonGroup aria-label="Month">
        <Button
          size="sm"
          variant="outline"
          aria-label="Previous month"
          onClick={() => onChange(shiftMonth(month, -1))}
        >
          Prev
        </Button>
        <ButtonGroupText className="min-w-32 justify-center bg-transparent text-xs">
          {formatMonth(month)}
        </ButtonGroupText>
        <Button
          size="sm"
          variant="outline"
          aria-label="Next month"
          onClick={() => onChange(shiftMonth(month, 1))}
        >
          Next
        </Button>
      </ButtonGroup>
      {month === currentMonth ? null : (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onChange(currentMonth)}
        >
          This month
        </Button>
      )}
    </div>
  );
}

interface PostsToolbarProps {
  filters: PostFilters;
  accounts: string[];
  currentMonth: string;
  isLoading: boolean;
  onChange: (patch: Partial<PostFilters>) => void;
}

export function PostsToolbar({
  filters,
  accounts,
  currentMonth,
  isLoading,
  onChange,
}: PostsToolbarProps) {
  const isCalendar = filters.view === "calendar";
  const { value: search, setValue: setSearch } = useUrlSearch(filters.q, (q) => onChange({ q }));
  const hasFilters =
    filters.q !== "" || filters.account !== "all" || (isCalendar && filters.status !== "all");

  return (
    <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
      {isCalendar ? (
        <MonthNavigation
          month={filters.month}
          currentMonth={currentMonth}
          onChange={(month) => onChange({ month })}
        />
      ) : null}
      <SearchInput
        className="col-span-2 sm:max-w-sm sm:min-w-48 sm:flex-1"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search posts…"
        aria-label="Search posts"
        aria-busy={isLoading}
      />
      <FilterSelect
        label="Filter by account"
        value={filters.account}
        options={[
          { value: "all", label: "All accounts" },
          ...accounts.map((account) => ({ value: account, label: account })),
        ]}
        onChange={(account) => onChange({ account })}
      />
      {/* The board already has one column per state. */}
      {isCalendar ? (
        <FilterSelect
          label="Filter by state"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(status) => onChange({ status: status as PostFilters["status"] })}
        />
      ) : null}
      {hasFilters ? (
        <Button
          size="sm"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => onChange({ q: "", account: "all", status: "all" })}
        >
          <HugeiconsIcon
            icon={Cancel01Icon}
            strokeWidth={2}
          />
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
