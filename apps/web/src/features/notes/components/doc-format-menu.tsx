"use client";

import { useState, type FormEvent } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Link01Icon,
  SourceCodeIcon,
  TextBoldIcon,
  TextItalicIcon,
  TextStrikethroughIcon,
} from "@hugeicons/core-free-icons";
import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";

const MARKS: { name: string; label: string; icon: IconSvgElement }[] = [
  { name: "bold", label: "Bold", icon: TextBoldIcon },
  { name: "italic", label: "Italic", icon: TextItalicIcon },
  { name: "strike", label: "Strikethrough", icon: TextStrikethroughIcon },
  { name: "code", label: "Code", icon: SourceCodeIcon },
];

export const FLOATING_MENU_CLASS =
  "z-40 flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md";

function LinkForm({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const [url, setUrl] = useState(() => String(editor.getAttributes("link").href ?? ""));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const chain = editor.chain().focus().extendMarkRange("link");
    const href = url.trim();
    if (href) chain.setLink({ href }).run();
    else chain.unsetLink().run();
    onDone();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-1"
    >
      <Input
        autoFocus
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onDone();
        }}
        aria-label="Link address"
        placeholder="https://"
        inputMode="url"
        autoCapitalize="none"
        className="h-8 w-52"
      />
      <Button
        type="submit"
        size="sm"
      >
        Apply
      </Button>
    </form>
  );
}

/** Text styles for the selected words. */
export function DocFormatMenu({ editor }: { editor: Editor }) {
  const [isEditingLink, setIsEditingLink] = useState(false);
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      [...MARKS.map((mark) => mark.name), "link"].filter((name) => current.isActive(name)),
  });

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="formatMenu"
      // Below the text, because phones show their own menu above it.
      options={{
        placement: "bottom",
        offset: 8,
        onHide: () => setIsEditingLink(false),
      }}
      className={FLOATING_MENU_CLASS}
    >
      {isEditingLink ? (
        <LinkForm
          editor={editor}
          onDone={() => setIsEditingLink(false)}
        />
      ) : (
        <>
          {MARKS.map(({ name, label, icon }) => (
            <Toggle
              key={name}
              size="sm"
              aria-label={label}
              title={label}
              pressed={active.includes(name)}
              onMouseDown={(event) => event.preventDefault()}
              onPressedChange={() => editor.chain().focus().toggleMark(name).run()}
            >
              <HugeiconsIcon
                icon={icon}
                strokeWidth={2}
              />
            </Toggle>
          ))}
          <Toggle
            size="sm"
            aria-label="Link"
            title="Link"
            pressed={active.includes("link")}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => setIsEditingLink(true)}
          >
            <HugeiconsIcon
              icon={Link01Icon}
              strokeWidth={2}
            />
          </Toggle>
        </>
      )}
    </BubbleMenu>
  );
}
