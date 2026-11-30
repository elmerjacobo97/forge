import type { IconSvgElement } from "@hugeicons/react";
import {
  Activity01Icon,
  Bookmark01Icon,
  BookOpen01Icon,
  Calendar03Icon,
  Idea01Icon,
  LayoutThreeColumnIcon,
  Note01Icon,
  WebhookIcon,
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
    id: "dev-board",
    path: "/dev-board",
    name: "Dev Board",
    description: "Kanban board with auto time tracking for dev tasks",
    icon: LayoutThreeColumnIcon,
    category: "Productivity",
  },
  {
    id: "meetings",
    path: "/meetings",
    name: "Meetings",
    description: "Keep meeting notes and decisions together",
    icon: Calendar03Icon,
    category: "Productivity",
  },
  {
    id: "ideas",
    path: "/ideas",
    name: "Ideas",
    description: "Capture and track product, app, and business ideas",
    icon: Idea01Icon,
    category: "Productivity",
  },
  {
    id: "journal",
    path: "/journal",
    name: "Journal",
    description: "Weekly log of entries, meetings, and ticket activity",
    icon: BookOpen01Icon,
    category: "Productivity",
  },
  {
    id: "notes",
    path: "/notes",
    name: "Notes",
    description: "Personal knowledge base for fixes, configs, and decisions",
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
  {
    id: "webhook-inspector",
    path: "/webhook-inspector",
    name: "Webhook Inspector",
    description: "Create temporary URLs that capture and inspect incoming HTTP requests",
    icon: WebhookIcon,
    category: "Network",
  },
  {
    id: "uptime-monitor",
    path: "/uptime-monitor",
    name: "Uptime Monitor",
    description: "Monitor your URLs with scheduled HTTP checks and Telegram alerts",
    icon: Activity01Icon,
    category: "Network",
  },
];

export function getToolByPath(path: string): ToolDef | undefined {
  return tools.find((t) => t.path === path) ?? tools.find((t) => path.startsWith(`${t.path}/`));
}
