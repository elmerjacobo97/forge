"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Calendar03Icon,
  Clock01Icon,
  Folder01Icon,
  Note01Icon,
  TaskDone01Icon,
} from "@hugeicons/core-free-icons";

import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Spinner } from "@/components/ui/spinner";
import { COLUMN_LABELS } from "@/features/dev-board/types/board";
import type { Project } from "@/features/dev-board/types/project";
import { DOC_KIND_LABELS } from "@/features/notes/utils/doc-meta";
import { postHref } from "@/features/posts/utils/post-links";
import { POST_STATUS_LABELS } from "@/features/posts/utils/post-meta";
import { useWorkspaceSearch } from "@/features/search/hooks/use-workspace-search";
import { tools } from "@/lib/tools";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenQuickLog: () => void;
  projects: Project[];
}

interface PaletteItemProps {
  value: string;
  icon: IconSvgElement;
  label: string;
  hint?: string;
  onSelect: () => void;
}

function PaletteItem({ value, icon, label, hint, onSelect }: PaletteItemProps) {
  return (
    <CommandItem
      value={value}
      onSelect={onSelect}
    >
      <HugeiconsIcon
        icon={icon}
        strokeWidth={2}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint ? (
        <CommandShortcut className="max-w-2/5 truncate tracking-normal">{hint}</CommandShortcut>
      ) : null}
    </CommandItem>
  );
}

function matches(query: string, ...texts: string[]): boolean {
  const text = texts.join(" ").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

export function CommandPalette({
  open,
  onOpenChange,
  onOpenQuickLog,
  projects,
}: CommandPaletteProps) {
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Search docs, tickets, posts, projects, and actions"
      className="top-4 max-w-[calc(100%-2rem)] sm:top-1/4 sm:max-w-xl"
    >
      <PaletteContent
        projects={projects}
        onClose={() => onOpenChange(false)}
        onOpenQuickLog={onOpenQuickLog}
      />
    </CommandDialog>
  );
}

interface PaletteContentProps {
  projects: Project[];
  onClose: () => void;
  onOpenQuickLog: () => void;
}

function PaletteContent({ projects, onClose, onOpenQuickLog }: PaletteContentProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { results, isSearching, hasFailed } = useWorkspaceSearch(query);

  const search = query.trim();
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));
  const visibleTools = tools.filter((tool) => matches(search, tool.name, tool.description));
  const visibleProjects = projects.filter((project) =>
    search ? matches(search, project.name) : project.status !== "archived",
  );
  const showQuickLog = matches(search, "log work meeting review support");
  const isEmpty =
    !showQuickLog &&
    visibleTools.length +
      visibleProjects.length +
      results.docs.length +
      results.tickets.length +
      results.posts.length ===
      0;

  function open(path: string) {
    router.push(path);
    onClose();
  }

  return (
    // The server filters docs, tickets, and posts, so cmdk must not filter them again.
    <Command shouldFilter={false}>
      <CommandInput
        placeholder="Search docs, tickets, posts, projects…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList className="max-h-[60dvh]">
        {results.tickets.length > 0 ? (
          <CommandGroup heading="Tickets">
            {results.tickets.map((ticket) => (
              <PaletteItem
                key={ticket.id}
                value={`ticket-${ticket.id}`}
                icon={TaskDone01Icon}
                label={ticket.title}
                hint={[projectNames.get(ticket.projectId), COLUMN_LABELS[ticket.column]]
                  .filter(Boolean)
                  .join(" · ")}
                onSelect={() => open(`/dev-board/${ticket.projectId}?ticket=${ticket.id}`)}
              />
            ))}
          </CommandGroup>
        ) : null}
        {results.docs.length > 0 ? (
          <CommandGroup heading="Docs">
            {results.docs.map((doc) => (
              <PaletteItem
                key={doc.id}
                value={`doc-${doc.id}`}
                icon={Note01Icon}
                label={doc.title}
                hint={[
                  doc.projectId ? projectNames.get(doc.projectId) : "Personal",
                  DOC_KIND_LABELS[doc.kind],
                ]
                  .filter(Boolean)
                  .join(" · ")}
                onSelect={() => open(`/docs?doc=${doc.id}`)}
              />
            ))}
          </CommandGroup>
        ) : null}
        {results.posts.length > 0 ? (
          <CommandGroup heading="Posts">
            {results.posts.map((post) => (
              <PaletteItem
                key={post.id}
                value={`post-${post.id}`}
                icon={Calendar03Icon}
                label={post.title}
                hint={`${post.account} · ${POST_STATUS_LABELS[post.status]}`}
                onSelect={() => open(postHref(post))}
              />
            ))}
          </CommandGroup>
        ) : null}
        {visibleProjects.length > 0 ? (
          <CommandGroup heading="Projects">
            {visibleProjects.map((project) => (
              <PaletteItem
                key={project.id}
                value={`project-${project.id}`}
                icon={Folder01Icon}
                label={project.name}
                onSelect={() => open(`/dev-board/${project.id}`)}
              />
            ))}
          </CommandGroup>
        ) : null}
        {visibleTools.length > 0 ? (
          <CommandGroup heading="Go to">
            {visibleTools.map((tool) => (
              <PaletteItem
                key={tool.id}
                value={`tool-${tool.id}`}
                icon={tool.icon}
                label={tool.name}
                onSelect={() => open(tool.path)}
              />
            ))}
          </CommandGroup>
        ) : null}
        {showQuickLog ? (
          <CommandGroup heading="Actions">
            <PaletteItem
              value="action-log-work"
              icon={Clock01Icon}
              label="Log work"
              hint="⌘⇧L"
              onSelect={() => {
                onClose();
                onOpenQuickLog();
              }}
            />
          </CommandGroup>
        ) : null}
        <div
          role="status"
          className="flex items-center justify-center gap-2 text-sm text-muted-foreground not-empty:py-3"
        >
          {isSearching ? (
            <>
              <Spinner aria-hidden />
              Searching…
            </>
          ) : null}
          {hasFailed ? "Docs, tickets, and posts could not be searched. Try again." : null}
          {isEmpty && !isSearching && !hasFailed ? "No results found." : null}
        </div>
      </CommandList>
    </Command>
  );
}
