"use client";

import { useImperativeHandle, useState, type Ref } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Extension } from "@tiptap/core";
import { ReactRenderer } from "@tiptap/react";
import Suggestion, { type SuggestionProps } from "@tiptap/suggestion";

import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { findSlashCommands, type SlashCommand } from "../utils/slash-commands";

interface SlashMenuHandle {
  handleKey: (key: string) => boolean;
}

interface SlashMenuProps {
  items: SlashCommand[];
  command: (item: SlashCommand) => void;
  ref?: Ref<SlashMenuHandle>;
}

function SlashMenu({ items, command, ref }: SlashMenuProps) {
  const [selectedTitle, setSelectedTitle] = useState("");
  const selectedIndex = Math.max(
    items.findIndex((item) => item.title === selectedTitle),
    0,
  );
  const selected = items[selectedIndex];

  // The cursor stays in the document, so the editor passes the keys on.
  useImperativeHandle(ref, () => ({
    handleKey(key) {
      if (!selected) return false;
      if (key === "Enter" || key === "Tab") {
        command(selected);
        return true;
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[key];
      if (!step) return false;
      setSelectedTitle(items[(selectedIndex + step + items.length) % items.length]?.title ?? "");
      return true;
    },
  }));

  if (!selected) return null;

  return (
    <Command
      label="Add a block"
      shouldFilter={false}
      value={selected.title}
      onValueChange={setSelectedTitle}
      onMouseDown={(event) => event.preventDefault()}
      className="h-auto w-56 border border-border shadow-md"
    >
      <CommandList>
        <CommandGroup heading="Add a block">
          {items.map((item) => (
            <CommandItem
              key={item.title}
              value={item.title}
              onSelect={() => command(item)}
            >
              <HugeiconsIcon
                icon={item.icon}
                strokeWidth={2}
              />
              {item.title}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

type SlashSuggestionProps = SuggestionProps<SlashCommand, SlashCommand>;

function createSlashMenuRenderer() {
  let menu: ReactRenderer<SlashMenuHandle, SlashMenuProps> | null = null;
  let unmount: (() => void) | null = null;

  return {
    onStart(props: SlashSuggestionProps) {
      menu = new ReactRenderer<SlashMenuHandle, SlashMenuProps>(SlashMenu, {
        editor: props.editor,
        props: { items: props.items, command: props.command },
        className: "z-50",
      });
      unmount = props.mount(menu.element);
    },
    onUpdate(props: SlashSuggestionProps) {
      menu?.updateProps({ items: props.items, command: props.command });
    },
    onKeyDown: ({ event }: { event: KeyboardEvent }) => menu?.ref?.handleKey(event.key) ?? false,
    onExit() {
      unmount?.();
      menu?.destroy();
      menu = null;
      unmount = null;
    },
  };
}

/** Opens the list of blocks when a line starts with "/". */
export const SlashMenuExtension = Extension.create({
  name: "slashMenu",
  addProseMirrorPlugins() {
    return [
      Suggestion<SlashCommand, SlashCommand>({
        editor: this.editor,
        char: "/",
        startOfLine: true,
        // Blocks go between other blocks, not inside a list or a table cell.
        allow: ({ state, range }) => {
          const position = state.doc.resolve(range.from);
          return position.depth === 1 && position.parent.type.name === "paragraph";
        },
        items: ({ query }) => findSlashCommands(query),
        command: ({ editor, range, props: item }) => {
          item.run(editor.chain().focus().deleteRange(range)).run();
        },
        render: createSlashMenuRenderer,
      }),
    ];
  },
});
