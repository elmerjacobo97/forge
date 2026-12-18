"use client";

import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Clock01Icon } from "@hugeicons/core-free-icons";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { tools } from "@/lib/tools";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenQuickLog?: () => void;
}

export function CommandPalette({ open, onOpenChange, onOpenQuickLog }: CommandPaletteProps) {
  const router = useRouter();

  function selectTool(path: string) {
    router.push(path);
    onOpenChange(false);
  }

  function openQuickLog() {
    onOpenChange(false);
    onOpenQuickLog?.();
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command palette"
      description="Search for a tool or action"
      className="max-h-[90vh] max-w-xl"
    >
      <Command>
        <CommandInput placeholder="Search tools or actions..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          {onOpenQuickLog ? (
            <CommandGroup heading="Actions">
              <CommandItem
                value="log work quick work log meeting review support"
                onSelect={openQuickLog}
              >
                <HugeiconsIcon
                  icon={Clock01Icon}
                  strokeWidth={2}
                  className="size-4 shrink-0"
                />
                <span className="flex-1 truncate">Log work</span>
                <CommandShortcut>⌘⇧L</CommandShortcut>
              </CommandItem>
            </CommandGroup>
          ) : null}
          <CommandGroup heading="Tools">
            {tools.map((tool) => (
              <CommandItem
                key={tool.id}
                value={`${tool.id} ${tool.name} ${tool.category}`}
                onSelect={() => selectTool(tool.path)}
              >
                <HugeiconsIcon
                  icon={tool.icon}
                  strokeWidth={2}
                  className="size-4 shrink-0"
                />
                <span className="flex-1 truncate">{tool.name}</span>
                <CommandShortcut>{tool.category}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
