"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { extractHeadings } from "../utils/extract-headings";
import { DocMarkdown } from "./doc-markdown";
import { DocToc } from "./doc-toc";

export const DOC_EDITOR_MODES = ["view", "edit", "markdown", "split"] as const;
export type DocEditorMode = (typeof DOC_EDITOR_MODES)[number];

/** The editor is a large download, so only people who edit get it. */
const DocVisualEditor = dynamic(
  () => import("./doc-visual-editor").then((module) => module.DocVisualEditor),
  {
    ssr: false,
    loading: () => (
      <div
        className="space-y-3"
        role="status"
        aria-label="Loading the editor"
      >
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    ),
  },
);

interface DocEditorProps {
  mode: DocEditorMode;
  content: string;
  onChange: (value: string) => void;
  showToc?: boolean;
}

export function DocEditor({ mode, content, onChange, showToc = true }: DocEditorProps) {
  const headings = useMemo(() => extractHeadings(content), [content]);

  if (mode === "edit") {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="max-w-3xl">
          <DocVisualEditor
            content={content}
            onChange={onChange}
          />
        </div>
      </div>
    );
  }

  if (mode === "markdown") {
    return (
      <div className="flex min-h-0 flex-1 flex-col p-5">
        <Textarea
          value={content}
          onChange={(event) => onChange(event.target.value)}
          aria-label="Document markdown content"
          placeholder="Write your spec, note, or decision in Markdown…"
          className="field-sizing-fixed h-full min-h-0 flex-1 resize-none overflow-y-auto font-mono text-sm leading-6"
        />
      </div>
    );
  }

  if (mode === "split") {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="flex min-h-0 flex-col p-4">
          <Textarea
            value={content}
            onChange={(event) => onChange(event.target.value)}
            aria-label="Document markdown content"
            placeholder="Write your spec, note, or decision in Markdown…"
            className="field-sizing-fixed h-full min-h-0 flex-1 resize-none overflow-y-auto font-mono text-sm leading-6"
          />
        </div>
        <div className="min-h-0 overflow-y-auto p-5">
          <DocMarkdown content={content} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="flex gap-6 p-6">
        <div className="min-w-0 max-w-3xl flex-1">
          <DocMarkdown content={content} />
        </div>
        {showToc && headings.length > 0 ? (
          <div className="hidden xl:block">
            <div className="sticky top-6">
              <DocToc headings={headings} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
