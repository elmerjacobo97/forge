import { isValidElement, type ReactNode } from "react";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";
import { createHeadingSlugger } from "../utils/extract-headings";

function textFromChildren(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number") {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(textFromChildren).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(children)) {
    return textFromChildren(children.props.children);
  }
  return "";
}

function createComponents(slug: (text: string) => string): Components {
  return {
    h1: ({ node: _node, children, ...props }) => (
      <h1
        id={slug(textFromChildren(children))}
        className="mt-6 mb-3 scroll-mt-6 border-b border-border/60 pb-2 text-xl font-semibold tracking-tight first:mt-0"
        {...props}
      >
        {children}
      </h1>
    ),
    h2: ({ node: _node, children, ...props }) => (
      <h2
        id={slug(textFromChildren(children))}
        className="mt-6 mb-2.5 scroll-mt-6 text-lg font-semibold tracking-tight first:mt-0"
        {...props}
      >
        {children}
      </h2>
    ),
    h3: ({ node: _node, children, ...props }) => (
      <h3
        id={slug(textFromChildren(children))}
        className="mt-5 mb-2 scroll-mt-6 text-base font-semibold first:mt-0"
        {...props}
      >
        {children}
      </h3>
    ),
    h4: ({ node: _node, ...props }) => (
      <h4
        className="mt-4 mb-1.5 text-sm font-semibold first:mt-0"
        {...props}
      />
    ),
    p: ({ node: _node, ...props }) => (
      <p
        className="my-3 leading-7 first:mt-0 last:mb-0"
        {...props}
      />
    ),
    ul: ({ node: _node, ...props }) => (
      <ul
        className="my-3 list-disc space-y-1.5 pl-6"
        {...props}
      />
    ),
    ol: ({ node: _node, ...props }) => (
      <ol
        className="my-3 list-decimal space-y-1.5 pl-6"
        {...props}
      />
    ),
    li: ({ node: _node, ...props }) => (
      <li
        className="leading-7"
        {...props}
      />
    ),
    code: ({ node: _node, className, ...props }) => {
      const isBlock = typeof className === "string" && className.startsWith("language-");
      return (
        <code
          className={cn(
            "font-mono text-[13px]",
            !isBlock && "rounded bg-muted px-1.5 py-0.5 text-foreground",
            className,
          )}
          {...props}
        />
      );
    },
    pre: ({ node: _node, ...props }) => (
      <pre
        className="my-4 overflow-x-auto rounded-lg border border-border/60 bg-muted/50 p-3.5 font-mono text-[13px] leading-6"
        {...props}
      />
    ),
    a: ({ node: _node, ...props }) => (
      <a
        className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
        target="_blank"
        rel="noopener noreferrer"
        {...props}
      />
    ),
    blockquote: ({ node: _node, ...props }) => (
      <blockquote
        className="my-4 border-l-2 border-border pl-4 text-muted-foreground italic"
        {...props}
      />
    ),
    hr: ({ node: _node, ...props }) => (
      <hr
        className="my-6 border-border"
        {...props}
      />
    ),
    table: ({ node: _node, ...props }) => (
      <div className="my-4 overflow-x-auto">
        <table
          className="w-full border-collapse text-sm"
          {...props}
        />
      </div>
    ),
    th: ({ node: _node, ...props }) => (
      <th
        className="border border-border bg-muted/40 px-3 py-1.5 text-left font-medium"
        {...props}
      />
    ),
    td: ({ node: _node, ...props }) => (
      <td
        className="border border-border px-3 py-1.5"
        {...props}
      />
    ),
    input: ({ node: _node, ...props }) => (
      <input
        className="mr-1.5 align-middle accent-primary"
        readOnly
        {...props}
      />
    ),
  };
}

export function DocMarkdown({ content, className }: { content: string; className?: string }) {
  const components = createComponents(createHeadingSlugger());

  return (
    <article className={cn("text-sm text-foreground break-words", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </article>
  );
}
