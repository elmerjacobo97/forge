import type { IconSvgElement } from "@hugeicons/react";
import {
  Bookmark01Icon,
  Calendar03Icon,
  Clock01Icon,
  Folder01Icon,
  Note01Icon,
  Sun01Icon,
} from "@hugeicons/core-free-icons";

export interface ToolDef {
  id: string;
  path: string;
  name: string;
  description: string;
  icon: IconSvgElement;
  /** The page already offers "Log work", so the header hides its own button. */
  hasOwnLogWork?: boolean;
}

export const tools: ToolDef[] = [
  {
    id: "today",
    path: "/today",
    name: "Today",
    description: "Daily home with focus tickets, quick work log, and weekly summary",
    icon: Sun01Icon,
    hasOwnLogWork: true,
  },
  {
    id: "dev-board",
    path: "/dev-board",
    name: "Projects",
    description: "Kanban boards, docs, and analytics for each project",
    icon: Folder01Icon,
  },
  {
    id: "work-log",
    path: "/work-log",
    name: "Work Log",
    description: "Log off-ticket work and build your weekly summary",
    icon: Clock01Icon,
    hasOwnLogWork: true,
  },
  {
    id: "posts",
    path: "/posts",
    name: "Posts",
    description: "Content calendar to plan, prepare, and copy TikTok posts",
    icon: Calendar03Icon,
  },
  {
    id: "docs",
    path: "/docs",
    name: "Docs",
    description: "Specs, notes, meeting summaries, and decisions with shareable review",
    icon: Note01Icon,
  },
  {
    id: "resources",
    path: "/resources",
    name: "Resources",
    description: "Save and organize developer links and references",
    icon: Bookmark01Icon,
  },
];

export function getToolByPath(path: string): ToolDef | undefined {
  return tools.find((t) => t.path === path) ?? tools.find((t) => path.startsWith(`${t.path}/`));
}
