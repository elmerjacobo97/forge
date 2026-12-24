"use client";

import { useEffect, useRef } from "react";
import type { Editor } from "@tiptap/core";
import { Placeholder } from "@tiptap/extensions";
import { Slice } from "@tiptap/pm/model";
import { EditorContent, ReactNodeViewRenderer, useEditor } from "@tiptap/react";

import { EDITOR_CLASSES } from "../utils/doc-classes";
import { openVisualDocument, type VisualDocument } from "../utils/visual-document";
import { createDocumentExtensions } from "../utils/visual-extensions";
import { DocCodeBlockView } from "./doc-code-block-view";
import { DocFormatMenu } from "./doc-format-menu";
import { DocRawBlockView } from "./doc-raw-block-view";
import { SlashMenuExtension } from "./doc-slash-menu";
import { DocTableMenu } from "./doc-table-menu";

const extensions = [
  ...createDocumentExtensions({
    codeBlock: ReactNodeViewRenderer(DocCodeBlockView),
    rawBlock: ReactNodeViewRenderer(DocRawBlockView),
  }),
  Placeholder.configure({
    emptyNodeClass: EDITOR_CLASSES.placeholder,
    placeholder: ({ node }) => (node.type.name === "heading" ? "Heading" : "Type / to add a block"),
  }),
  SlashMenuExtension,
];

function openInEditor(editor: Editor, content: string): VisualDocument | null {
  if (!editor.markdown) return null;
  return openVisualDocument(content, editor.schema, editor.markdown);
}

/** Pasted Markdown becomes blocks. Rich text and single lines keep the default behavior. */
function pasteMarkdown(editor: Editor, clipboard: DataTransfer | null): boolean {
  const text = clipboard?.getData("text/plain").replace(/\r\n?/g, "\n") ?? "";
  const { $from } = editor.state.selection;
  const isPlainText = !clipboard?.getData("text/html") && text.trim().includes("\n");
  if (!isPlainText || $from.depth !== 1 || $from.parent.type.spec.code) return false;

  const blocks = openInEditor(editor, text)?.node.content;
  if (!blocks) return false;
  const openStart = blocks.firstChild?.type.name === "paragraph" ? 1 : 0;
  const openEnd = blocks.lastChild?.type.name === "paragraph" ? 1 : 0;
  editor.view.dispatch(
    editor.state.tr.replaceSelection(new Slice(blocks, openStart, openEnd)).scrollIntoView(),
  );
  return true;
}

interface DocVisualEditorProps {
  /** Markdown, which is also what `onChange` gives back. */
  content: string;
  onChange: (content: string) => void;
}

export function DocVisualEditor({ content, onChange }: DocVisualEditorProps) {
  const openedRef = useRef<{ editor: Editor; document: VisualDocument; content: string } | null>(
    null,
  );
  const editorRef = useRef<Editor | null>(null);

  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": "Document content",
        "aria-multiline": "true",
        // iOS zooms the page when the text being edited is smaller than 16px.
        class: "min-h-[420px] text-base text-foreground break-words outline-none md:text-sm",
      },
      handlePaste: (_view, event) =>
        editorRef.current ? pasteMarkdown(editorRef.current, event.clipboardData) : false,
    },
    onUpdate: ({ editor: updatedEditor }) => {
      const opened = openedRef.current;
      if (opened?.editor !== updatedEditor) return;
      opened.content = opened.document.toMarkdown(updatedEditor.state.doc);
      onChange(opened.content);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
    if (!editor) return;
    const opened = openedRef.current;
    // The text only comes from outside when it opens or when another copy of the doc is loaded.
    if (opened?.editor === editor && opened.content === content) return;

    const document = openInEditor(editor, content);
    if (!document) return;
    openedRef.current = { editor, document, content };
    editor
      .chain()
      .setMeta("addToHistory", false)
      .setContent(document.node.toJSON(), { emitUpdate: false })
      .run();
  }, [editor, content]);

  if (!editor) return null;

  return (
    <>
      <EditorContent editor={editor} />
      <DocFormatMenu editor={editor} />
      <DocTableMenu editor={editor} />
    </>
  );
}
