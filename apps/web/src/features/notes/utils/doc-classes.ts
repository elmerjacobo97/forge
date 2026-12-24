/** One look for a document, shared by the reading view and the visual editor. */
export const SECTION_HEADINGS = {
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

export const DOC_INLINE_CODE_CLASS = "rounded bg-muted px-1.5 py-0.5 text-foreground";

export const DOC_BLOCK_CLASSES = {
  h4: "mt-4 mb-1.5 text-sm font-semibold first:mt-0",
  paragraph: "my-3 leading-7 first:mt-0 last:mb-0",
  bulletList: "my-3 list-disc space-y-1.5 pl-6",
  orderedList: "my-3 list-decimal space-y-1.5 pl-6",
  listItem: "leading-7",
  codeBlock:
    "my-4 overflow-x-auto rounded-lg border border-border/60 bg-muted/50 p-3.5 font-mono text-[13px] leading-6",
  link: "font-medium text-primary underline underline-offset-4 hover:opacity-80",
  blockquote: "my-4 border-l-2 border-border pl-4 text-muted-foreground italic",
  divider: "my-6 border-border",
  tableWrapper: "my-4 overflow-x-auto",
  table: "w-full border-collapse text-sm",
  tableHeader: "border border-border bg-muted/40 px-3 py-1.5 text-left font-medium",
  tableCell: "border border-border px-3 py-1.5",
} as const;

/** What only the editor needs: it wraps list and cell text in paragraphs, and marks states. */
export const EDITOR_CLASSES = {
  tightParagraphs: "[&>p]:my-0",
  selectedCell: "[&.selectedCell]:bg-muted",
  taskList: "my-3 list-none space-y-1.5",
  taskItem:
    "flex items-start gap-2 leading-7 [&>div]:min-w-0 [&>div]:flex-1 [&_input]:accent-primary",
  image: "my-4 max-w-full",
  placeholder:
    "before:pointer-events-none before:float-left before:h-0 before:text-muted-foreground before:content-[attr(data-placeholder)]",
} as const;
