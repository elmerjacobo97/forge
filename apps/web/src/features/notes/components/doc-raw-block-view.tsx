"use client";

import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";

import { cn } from "@/lib/utils";

/** Part of a document the visual editor cannot show, kept exactly as it was written. */
export function DocRawBlockView({ node, selected }: ReactNodeViewProps) {
  return (
    <NodeViewWrapper
      className={cn(
        "my-4 rounded-lg border border-dashed border-border p-3.5",
        selected && "border-ring",
      )}
    >
      <pre className="overflow-x-auto font-mono text-[13px] leading-6 whitespace-pre-wrap">
        {String(node.attrs.source)}
      </pre>
      <p className="mt-2 text-xs text-muted-foreground">Edit this part in Markdown mode.</p>
    </NodeViewWrapper>
  );
}
