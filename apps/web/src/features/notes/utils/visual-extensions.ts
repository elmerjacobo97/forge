import { mergeAttributes, Node, type Extensions, type NodeViewRenderer } from "@tiptap/core";
import Code from "@tiptap/extension-code";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableCell, TableHeader, TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import CodeBlock from "@tiptap/extension-code-block";
import Heading from "@tiptap/extension-heading";
import StarterKit from "@tiptap/starter-kit";

import { cn } from "@/lib/utils";
import {
  DOC_BLOCK_CLASSES,
  DOC_INLINE_CODE_CLASS,
  EDITOR_CLASSES,
  SECTION_HEADINGS,
} from "./doc-classes";
import { RAW_BLOCK_NAME } from "./visual-document";

/** A block shown as text because the editor cannot represent it without changing it. */
const RawBlock = Node.create({
  name: RAW_BLOCK_NAME,
  group: "block",
  atom: true,
  addAttributes() {
    return {
      source: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-raw-markdown"),
        renderHTML: ({ source }) => ({ "data-raw-markdown": source as string }),
      },
    };
  },
  parseHTML: () => [{ tag: "pre[data-raw-markdown]" }],
  renderHTML: ({ HTMLAttributes, node }) => ["pre", HTMLAttributes, String(node.attrs.source)],
});

/** A Markdown table cell is one line, so it cannot hold a list or two paragraphs. */
const CELL_CONTENT = "paragraph";

const HEADING_CLASSES: Record<number, string> = {
  1: cn(SECTION_HEADINGS.h1.spacing, SECTION_HEADINGS.h1.text),
  2: cn(SECTION_HEADINGS.h2.spacing, SECTION_HEADINGS.h2.text),
  3: cn(SECTION_HEADINGS.h3.spacing, SECTION_HEADINGS.h3.text),
};

const DocHeading = Heading.extend({
  renderHTML({ node, HTMLAttributes }) {
    const level = node.attrs.level as number;
    const className = HEADING_CLASSES[level] ?? DOC_BLOCK_CLASSES.h4;
    return [`h${level}`, mergeAttributes(HTMLAttributes, { class: className }), 0];
  },
});

function withClass(...classNames: string[]) {
  return { HTMLAttributes: { class: cn(...classNames) } };
}

interface BlockViews {
  codeBlock: NodeViewRenderer;
  rawBlock: NodeViewRenderer;
}

/** Only what Markdown can save is turned on. */
const textExtensions: Extensions = [
  StarterKit.configure({
    code: false,
    codeBlock: false,
    heading: false,
    underline: false,
    paragraph: withClass(DOC_BLOCK_CLASSES.paragraph),
    bulletList: withClass(DOC_BLOCK_CLASSES.bulletList),
    orderedList: withClass(DOC_BLOCK_CLASSES.orderedList),
    listItem: withClass(DOC_BLOCK_CLASSES.listItem, EDITOR_CLASSES.tightParagraphs),
    blockquote: withClass(DOC_BLOCK_CLASSES.blockquote),
    horizontalRule: withClass(DOC_BLOCK_CLASSES.divider),
    link: { openOnClick: false, ...withClass(DOC_BLOCK_CLASSES.link) },
  }),
  DocHeading,
  // By default, code cannot also be bold or a link. In Markdown it can.
  Code.extend({ excludes: "" }).configure(
    withClass("font-mono text-[13px]", DOC_INLINE_CODE_CLASS),
  ),
  TableKit.configure({
    tableCell: false,
    tableHeader: false,
    table: { renderWrapper: true, ...withClass(DOC_BLOCK_CLASSES.table) },
  }),
  TableCell.extend({ content: CELL_CONTENT }).configure(
    withClass(
      DOC_BLOCK_CLASSES.tableCell,
      EDITOR_CLASSES.tightParagraphs,
      EDITOR_CLASSES.selectedCell,
    ),
  ),
  TableHeader.extend({ content: CELL_CONTENT }).configure(
    withClass(
      DOC_BLOCK_CLASSES.tableHeader,
      EDITOR_CLASSES.tightParagraphs,
      EDITOR_CLASSES.selectedCell,
    ),
  ),
  TaskList.configure(withClass(EDITOR_CLASSES.taskList)),
  TaskItem.configure({
    nested: true,
    ...withClass(EDITOR_CLASSES.taskItem),
  }),
  Image.configure(withClass(EDITOR_CLASSES.image)),
  Markdown,
];

/** Everything a document can contain, with the components that draw the special blocks. */
export function createDocumentExtensions(views?: BlockViews): Extensions {
  const codeBlock = CodeBlock.configure(withClass(DOC_BLOCK_CLASSES.codeBlock));
  if (!views) return [...textExtensions, codeBlock, RawBlock];

  return [
    ...textExtensions,
    codeBlock.extend({ addNodeView: () => views.codeBlock }),
    RawBlock.extend({ addNodeView: () => views.rawBlock }),
  ];
}
