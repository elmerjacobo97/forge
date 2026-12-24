"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

interface KeyboardShortcutsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ShortcutDef {
  description: string;
  keys: string[];
}

function isMac() {
  if (typeof navigator === "undefined") return false;
  return navigator.platform.toLowerCase().startsWith("mac");
}

const shortcuts: ShortcutDef[] = [
  { description: "Search", keys: ["Cmd", "K"] },
  { description: "Quick log work", keys: ["Cmd", "Shift", "L"] },
  { description: "Save the open doc", keys: ["Cmd", "S"] },
  { description: "Open keyboard shortcuts", keys: ["Cmd", "/"] },
  { description: "Close dialogs and menus", keys: ["Esc"] },
];

export function KeyboardShortcuts({ open, onOpenChange }: KeyboardShortcutsProps) {
  const mac = isMac();

  return (
    <Dialog
      disablePointerDismissal
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Quick ways to move around Forge.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1">
          {shortcuts.map((shortcut) => (
            <div
              key={shortcut.description}
              className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted/50"
            >
              <span className="text-sm">{shortcut.description}</span>
              <KbdGroup>
                {shortcut.keys.map((key) => (
                  <Kbd key={key}>{key === "Cmd" ? (mac ? "⌘" : "Ctrl") : key}</Kbd>
                ))}
              </KbdGroup>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
