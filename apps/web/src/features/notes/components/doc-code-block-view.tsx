"use client";

import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";

import { Input } from "@/components/ui/input";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { DOC_BLOCK_CLASSES } from "../utils/doc-classes";
import { DocDiagram } from "./doc-diagram";

const DIAGRAM_LANGUAGE = "mermaid";

function DiagramPreview({ source }: { source: string }) {
  return <DocDiagram source={useDebounce(source)} />;
}

/** A code block with its language, and the drawing when the code is a diagram. */
export function DocCodeBlockView({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const language = (node.attrs.language as string | null) ?? "";

  return (
    <NodeViewWrapper className="my-4">
      <div contentEditable={false}>
        <Input
          value={language}
          onChange={(event) => updateAttributes({ language: event.target.value || null })}
          onKeyDown={(event) => {
            if (event.key === "Enter") editor.commands.focus();
          }}
          aria-label="Code language"
          placeholder="Language"
          spellCheck={false}
          autoCapitalize="none"
          className="mb-1.5 h-7 w-32 font-mono text-xs"
        />
      </div>
      <pre className={cn(DOC_BLOCK_CLASSES.codeBlock, "mt-0")}>
        <NodeViewContent<"code"> as="code" />
      </pre>
      {language === DIAGRAM_LANGUAGE && node.textContent.trim() ? (
        <div contentEditable={false}>
          <DiagramPreview source={node.textContent} />
        </div>
      ) : null}
    </NodeViewWrapper>
  );
}
