import type { IconSvgElement } from "@hugeicons/react";
import {
  CheckListIcon,
  Heading01Icon,
  Heading02Icon,
  Heading03Icon,
  LeftToRightListBulletIcon,
  LeftToRightListNumberIcon,
  ParagraphIcon,
  QuoteUpIcon,
  SolidLine01Icon,
  SourceCodeIcon,
  Table01Icon,
  WorkflowSquare01Icon,
} from "@hugeicons/core-free-icons";
import type { ChainedCommands } from "@tiptap/core";

const NEW_TABLE = { rows: 3, cols: 3, withHeaderRow: true };
const NEW_DIAGRAM = "flowchart LR\n  A[Start] --> B[End]";

export interface SlashCommand {
  title: string;
  keywords: string[];
  icon: IconSvgElement;
  run: (chain: ChainedCommands) => ChainedCommands;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    title: "Text",
    keywords: ["paragraph", "plain"],
    icon: ParagraphIcon,
    run: (chain) => chain.setParagraph(),
  },
  {
    title: "Heading 1",
    keywords: ["h1", "title"],
    icon: Heading01Icon,
    run: (chain) => chain.setHeading({ level: 1 }),
  },
  {
    title: "Heading 2",
    keywords: ["h2", "section"],
    icon: Heading02Icon,
    run: (chain) => chain.setHeading({ level: 2 }),
  },
  {
    title: "Heading 3",
    keywords: ["h3", "subsection"],
    icon: Heading03Icon,
    run: (chain) => chain.setHeading({ level: 3 }),
  },
  {
    title: "Bulleted list",
    keywords: ["ul", "points"],
    icon: LeftToRightListBulletIcon,
    run: (chain) => chain.toggleBulletList(),
  },
  {
    title: "Numbered list",
    keywords: ["ol", "ordered", "steps"],
    icon: LeftToRightListNumberIcon,
    run: (chain) => chain.toggleOrderedList(),
  },
  {
    title: "To-do list",
    keywords: ["task", "checkbox", "todo"],
    icon: CheckListIcon,
    run: (chain) => chain.toggleTaskList(),
  },
  {
    title: "Table",
    keywords: ["grid", "rows", "columns"],
    icon: Table01Icon,
    run: (chain) => chain.insertTable(NEW_TABLE),
  },
  {
    title: "Diagram",
    keywords: ["mermaid", "flowchart", "chart"],
    icon: WorkflowSquare01Icon,
    run: (chain) =>
      chain.insertContent({
        type: "codeBlock",
        attrs: { language: "mermaid" },
        content: [{ type: "text", text: NEW_DIAGRAM }],
      }),
  },
  {
    title: "Code",
    keywords: ["snippet", "pre"],
    icon: SourceCodeIcon,
    run: (chain) => chain.setCodeBlock(),
  },
  {
    title: "Quote",
    keywords: ["blockquote", "callout"],
    icon: QuoteUpIcon,
    run: (chain) => chain.setBlockquote(),
  },
  {
    title: "Divider",
    keywords: ["line", "hr", "separator"],
    icon: SolidLine01Icon,
    run: (chain) => chain.setHorizontalRule(),
  },
];

export function findSlashCommands(query: string): SlashCommand[] {
  const text = query.trim().toLowerCase();
  return SLASH_COMMANDS.filter(({ title, keywords }) =>
    [title.toLowerCase(), ...keywords].some(
      (name) => name.startsWith(text) || name.includes(` ${text}`),
    ),
  );
}
