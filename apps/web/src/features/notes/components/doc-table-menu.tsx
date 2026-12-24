"use client";

import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Delete02Icon,
  DeleteColumnIcon,
  DeleteRowIcon,
  InsertColumnRightIcon,
  InsertRowDownIcon,
} from "@hugeicons/core-free-icons";
import type { ChainedCommands } from "@tiptap/core";
import { findParentNode, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";

import { Button } from "@/components/ui/button";
import { FLOATING_MENU_CLASS } from "./doc-format-menu";

const ACTIONS: {
  label: string;
  icon: IconSvgElement;
  run: (chain: ChainedCommands) => ChainedCommands;
}[] = [
  { label: "Add row below", icon: InsertRowDownIcon, run: (chain) => chain.addRowAfter() },
  {
    label: "Add column to the right",
    icon: InsertColumnRightIcon,
    run: (chain) => chain.addColumnAfter(),
  },
  { label: "Delete row", icon: DeleteRowIcon, run: (chain) => chain.deleteRow() },
  { label: "Delete column", icon: DeleteColumnIcon, run: (chain) => chain.deleteColumn() },
  { label: "Delete table", icon: Delete02Icon, run: (chain) => chain.deleteTable() },
];

function currentTableElement(editor: Editor): Element | null {
  const table = findParentNode((node) => node.type.name === "table")(editor.state.selection);
  const element = table ? editor.view.nodeDOM(table.pos) : null;
  return element instanceof Element ? element : null;
}

/** Rows and columns, shown over the table that holds the cursor. */
export function DocTableMenu({ editor }: { editor: Editor }) {
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="tableMenu"
      shouldShow={({ editor: current, state }) =>
        current.isEditable && state.selection.empty && current.isActive("table")
      }
      getReferencedVirtualElement={() => currentTableElement(editor)}
      options={{ placement: "top-start", offset: 6 }}
      className={FLOATING_MENU_CLASS}
    >
      {ACTIONS.map(({ label, icon, run }) => (
        <Button
          key={label}
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={label}
          title={label}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run(editor.chain().focus()).run()}
        >
          <HugeiconsIcon
            icon={icon}
            strokeWidth={2}
          />
        </Button>
      ))}
    </BubbleMenu>
  );
}
