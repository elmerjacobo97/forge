import type { ComponentProps, ReactNode } from "react";
import type { Components, ExtraProps } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";
import { rehypeHeadingIds } from "../utils/rehype-heading-ids";
import { DocDiagram } from "./doc-diagram";

const MERMAID_CLASS = "language-mermaid";

function getDiagramSource(pre: ExtraProps["node"]): string | null {
  const code = pre?.children[0];
  if (code?.type !== "element") return null;

  const { className } = code.properties;
  if (!Array.isArray(className) || !className.includes(MERMAID_CLASS)) return null;

  const text = code.children[0];
  return text?.type === "text" ? text.value : null;
}

function CodeBlock({ node, ...props }: ComponentProps<"pre"> & ExtraProps) {
  const diagramSource = getDiagramSource(node);
  if (diagramSource) return <DocDiagram source={diagramSource} />;

  return (
    <pre
      className="my-4 overflow-x-auto rounded-lg border border-border/60 bg-muted/50 p-3.5 font-mono text-[13px] leading-6"
      {...props}
    />
  );
}

type RenderSectionAction = (sectionId: string) => ReactNode;

const SECTION_HEADINGS = {
  h1: {
    spacing: "mt-6 mb-3 border-b border-border/60 pb-2 first:mt-0",
    text: "scroll-mt-6 text-xl font-semibold tracking-tight",
  },
  h2: {
    spacing: "mt-6 mb-2.5 first:mt-0",
    text: "scroll-mt-6 text-lg font-semibold tracking-tight",
  },
  h3: {
    spacing: "mt-5 mb-2 first:mt-0",
    text: "scroll-mt-6 text-base font-semibold",
  },
} as const;

function createSectionHeading(
  Heading: keyof typeof SECTION_HEADINGS,
  renderSectionAction?: RenderSectionAction,
) {
  const { spacing, text } = SECTION_HEADINGS[Heading];

  return function SectionHeading({ node: _node, ...props }: ComponentProps<"h1"> & ExtraProps) {
    const action = props.id ? renderSectionAction?.(props.id) : null;
    if (!action) {
      return (
        <Heading
          className={cn(spacing, text)}
          {...props}
        />
      );
    }

    return (
      <div className={cn("flex items-center gap-1", spacing)}>
        <Heading
          className={cn("min-w-0", text)}
          {...props}
        />
        {action}
      </div>
    );
  };
}

function createSectionHeadings(renderSectionAction?: RenderSectionAction): Components {
  return {
    h1: createSectionHeading("h1", renderSectionAction),
    h2: createSectionHeading("h2", renderSectionAction),
    h3: createSectionHeading("h3", renderSectionAction),
  };
}

const components: Components = {
  ...createSectionHeadings(),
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
  pre: CodeBlock,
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

interface DocMarkdownProps {
  content: string;
  className?: string;
  /**
   * Shown next to each section heading. Pass it only from a Server Component: it makes new
   * heading components, so a client re-render would reset the state of the action.
   */
  renderSectionAction?: RenderSectionAction;
}

export function DocMarkdown({ content, className, renderSectionAction }: DocMarkdownProps) {
  return (
    <article className={cn("text-sm text-foreground break-words", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHeadingIds]}
        components={
          renderSectionAction
            ? { ...components, ...createSectionHeadings(renderSectionAction) }
            : components
        }
      >
        {content}
      </ReactMarkdown>
    </article>
  );
}
