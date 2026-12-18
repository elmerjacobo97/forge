import type { IconSvgElement } from "@hugeicons/react";
import {
  Bookmark01Icon,
  Clock01Icon,
  LayoutThreeColumnIcon,
  Note01Icon,
  Sun01Icon,
} from "@hugeicons/core-free-icons";

export interface ToolDef {
  id: string;
  path: string;
  name: string;
  description: string;
  icon: IconSvgElement;
  category: string;
}

// Sidebar groups by first category appearance; keep high-value tools first.
export const tools: ToolDef[] = [
  {
    id: "today",
    path: "/today",
    name: "Today",
    description: "Daily home with focus tickets, quick work log, and weekly summary",
    icon: Sun01Icon,
    category: "Productivity",
  },
  {
    id: "dev-board",
    path: "/dev-board",
    name: "Dev Board",
    description: "Kanban board with auto time tracking for dev tasks",
    icon: LayoutThreeColumnIcon,
    category: "Productivity",
  },
  {
    id: "work-log",
    path: "/work-log",
    name: "Work Log",
    description: "Log off-ticket work and build your weekly summary",
    icon: Clock01Icon,
    category: "Productivity",
  },
  {
    id: "docs",
    path: "/docs",
    name: "Docs",
    description: "Specs, notes, meeting summaries, and decisions with shareable review",
    icon: Note01Icon,
    category: "Productivity",
  },
  {
    id: "resources",
    path: "/resources",
    name: "Resources",
    description: "Save and organize developer links and references",
    icon: Bookmark01Icon,
    category: "Resources",
  },
];

export function getToolByPath(path: string): ToolDef | undefined {
  return tools.find((t) => t.path === path) ?? tools.find((t) => path.startsWith(`${t.path}/`));
}
