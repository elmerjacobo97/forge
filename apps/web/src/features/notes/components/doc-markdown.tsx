import type { ComponentProps, ReactNode } from "react";
import type { Components, ExtraProps } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";
import { DOC_BLOCK_CLASSES, DOC_INLINE_CODE_CLASS, SECTION_HEADINGS } from "../utils/doc-classes";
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
      className={DOC_BLOCK_CLASSES.codeBlock}
      {...props}
    />
  );
}

type RenderSectionAction = (sectionId: string) => ReactNode;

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
      className={DOC_BLOCK_CLASSES.h4}
      {...props}
    />
  ),
  p: ({ node: _node, ...props }) => (
    <p
      className={DOC_BLOCK_CLASSES.paragraph}
      {...props}
    />
  ),
  ul: ({ node: _node, ...props }) => (
    <ul
      className={DOC_BLOCK_CLASSES.bulletList}
      {...props}
    />
  ),
  ol: ({ node: _node, ...props }) => (
    <ol
      className={DOC_BLOCK_CLASSES.orderedList}
      {...props}
    />
  ),
  li: ({ node: _node, ...props }) => (
    <li
      className={DOC_BLOCK_CLASSES.listItem}
      {...props}
    />
  ),
  code: ({ node: _node, className, ...props }) => {
    const isBlock = typeof className === "string" && className.startsWith("language-");
    return (
      <code
        className={cn("font-mono text-[13px]", !isBlock && DOC_INLINE_CODE_CLASS, className)}
        {...props}
      />
    );
  },
  pre: CodeBlock,
  a: ({ node: _node, ...props }) => (
    <a
      className={DOC_BLOCK_CLASSES.link}
      target="_blank"
      rel="noopener noreferrer"
      {...props}
    />
  ),
  blockquote: ({ node: _node, ...props }) => (
    <blockquote
      className={DOC_BLOCK_CLASSES.blockquote}
      {...props}
    />
  ),
  hr: ({ node: _node, ...props }) => (
    <hr
      className={DOC_BLOCK_CLASSES.divider}
      {...props}
    />
  ),
  table: ({ node: _node, ...props }) => (
    <div className={DOC_BLOCK_CLASSES.tableWrapper}>
      <table
        className={DOC_BLOCK_CLASSES.table}
        {...props}
      />
    </div>
  ),
  th: ({ node: _node, ...props }) => (
    <th
      className={DOC_BLOCK_CLASSES.tableHeader}
      {...props}
    />
  ),
  td: ({ node: _node, ...props }) => (
    <td
      className={DOC_BLOCK_CLASSES.tableCell}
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
