"use client";

import { useCallback, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";

import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AddResourceDialog } from "@/features/resources/components/add-resource-dialog";
import { CATEGORIES } from "@/features/resources/constants";
import type { ResourceFilters } from "@/features/resources/schemas/resources-schema";
import { useUrlSearch } from "@/lib/hooks/use-url-search";

function buildQuery(filters: ResourceFilters): string {
  const params = new URLSearchParams();
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.q) params.set("q", filters.q);
  return params.toString();
}

export function ResourcesToolbar({ filters }: { filters: ResourceFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isNavigating, startNavigating] = useTransition();

  const applyFilters = useCallback(
    (next: Partial<ResourceFilters>) => {
      const query = buildQuery({ ...filters, ...next });
      startNavigating(() => {
        router.replace(query ? `${pathname}?${query}` : pathname);
      });
    },
    [filters, pathname, router],
  );

  const { value: search, setValue: setSearch } = useUrlSearch(filters.q, (q) =>
    applyFilters({ q }),
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchInput
        className="w-full sm:w-64"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search resources..."
        aria-label="Search resources"
        aria-busy={isNavigating}
      />

      <div className="max-w-full overflow-x-auto">
        <ToggleGroup
          aria-label="Filter by category"
          variant="outline"
          size="sm"
          spacing={0}
          value={[filters.category]}
          onValueChange={([category]) => {
            if (category) applyFilters({ category: category as ResourceFilters["category"] });
          }}
        >
          {CATEGORIES.map((category) => (
            <ToggleGroupItem
              key={category.value}
              value={category.value}
              className="text-xs text-muted-foreground aria-pressed:text-foreground"
            >
              {category.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <Button
        size="sm"
        onClick={() => setIsAddDialogOpen(true)}
        className="ml-auto"
      >
        <HugeiconsIcon
          icon={PlusSignIcon}
          strokeWidth={2}
          className="size-3.5"
        />
        Add
      </Button>

      <AddResourceDialog
        isOpen={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
      />
    </div>
  );
}
