export type ForgeConfig = {
  url: string;
  anonKey: string;
};

export type ForgeSession = {
  userId: string;
  accessToken: string;
  refreshToken: string;
};

export const RESOURCE_CATEGORIES = ["docs", "git", "tool", "article", "other"] as const;

export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number];

export const COLUMNS = ["backlog", "todo", "in_progress", "validation", "review", "done"] as const;

export type ColumnId = (typeof COLUMNS)[number];

/** Columns where the ticket timer runs (mirrors move_dev_board_ticket RPC). */
export const TIMER_COLUMNS = ["in_progress", "validation"] as const;

export function isTimerColumn(column: ColumnId): boolean {
  return (TIMER_COLUMNS as readonly string[]).includes(column);
}

export const PRIORITIES = ["low", "med", "high"] as const;

export type Priority = (typeof PRIORITIES)[number];

export const COMPLEXITY_LEVELS = ["low", "medium", "high"] as const;

export type TicketComplexity = (typeof COMPLEXITY_LEVELS)[number];

export type TicketPlanningFields = {
  startDate: string | null;
  dueDate: string | null;
  complexity: TicketComplexity | null;
};

export type TicketPlanningCreateInput = {
  startDate?: string;
  dueDate?: string;
  complexity?: TicketComplexity;
};

export type TicketPlanningUpdateInput = TicketPlanningCreateInput & {
  clearStartDate?: boolean;
  clearDueDate?: boolean;
  clearComplexity?: boolean;
};

export type Project = {
  id: string;
  name: string;
  description: string;
  createdAt: string;
};

export type ProjectCreateInput = {
  name: string;
  description: string;
};

export type ProjectUpdateInput = Partial<ProjectCreateInput>;

export type Ticket = TicketPlanningFields & {
  id: string;
  projectId: string;
  title: string;
  description: string;
  column: ColumnId;
  position: number;
  priority: Priority;
  createdAt: string;
  timerStartedAt: string | null;
  totalElapsedMs: number;
  isPaused: boolean;
  lastMovedAt: string;
  branch: string | null;
  prUrl: string | null;
  responsibleName: string | null;
};

export interface TicketSummary extends TicketPlanningFields {
  id: string;
  projectId: string;
  title: string;
  column: ColumnId;
  priority: Priority;
  branch: string | null;
  prUrl: string | null;
  responsibleName: string | null;
  createdAt: string;
}

export type TicketCreateInput = TicketPlanningCreateInput & {
  projectId: string;
  title: string;
  description: string;
  priority: Priority;
  column: ColumnId;
  responsibleName?: string;
};

export type TicketUpdateInput = TicketPlanningUpdateInput &
  Partial<Pick<TicketCreateInput, "title" | "description" | "priority">> & {
    branch?: string;
    prUrl?: string;
    clearBranch?: boolean;
    clearPrUrl?: boolean;
    responsibleName?: string;
    clearResponsible?: boolean;
  };

export type TicketMoveInput = {
  id: string;
  column: ColumnId;
  branch?: string;
  prUrl?: string;
  clearBranch?: boolean;
  clearPrUrl?: boolean;
};

export type TicketTimeAdjustInput =
  | { id: string; set: number }
  | { id: string; setTotal: number }
  | { id: string; removeLast: true }
  | { id: string; stopAt: string }
  | { id: string; stopWith: number };

export const COMMENT_AUTHORS = ["user", "agent"] as const;

export type CommentAuthor = (typeof COMMENT_AUTHORS)[number];

export interface TicketComment {
  id: string;
  ticketId: string;
  author: CommentAuthor;
  body: string;
  createdAt: string;
}

export type TicketCommentInput = {
  body: string;
  author: CommentAuthor;
};

export interface NextTicketContext {
  ticket: Ticket | null;
  project: { id: string; name: string } | null;
  comments: TicketComment[];
  inProgress: Array<{
    ticket: Ticket;
    project: { id: string; name: string } | null;
  }>;
}

export const EVENT_TYPES = [
  "created",
  "moved",
  "started",
  "completed",
  "paused",
  "resumed",
] as const;

export type TicketEventType = (typeof EVENT_TYPES)[number];

export type TicketEvent = {
  id: string;
  ticketId: string;
  eventType: TicketEventType;
  fromColumn: ColumnId | null;
  toColumn: ColumnId | null;
  occurredAt: string;
};

export type ActivityTicket = {
  ticket: Ticket;
  project: { id: string; name: string } | null;
  events: TicketEvent[];
  comments: TicketComment[];
};

export type ActivityReport = {
  from: string;
  to: string;
  days: number;
  tickets: ActivityTicket[];
};

export type TicketReportInput = {
  days: number;
  since?: string;
  until?: string;
  projectId?: string;
  columns?: ColumnId[];
};

export type Resource = {
  id: string;
  title: string;
  url: string;
  category: ResourceCategory;
  description: string;
  tags: string[];
  createdAt: string;
};

export type ResourceCreateInput = {
  title: string;
  url: string;
  category: ResourceCategory;
  description: string;
  tags: string[];
};

export type ResourceUpdateInput = Partial<ResourceCreateInput>;

export type ResourceListOptions = ListOptions & {
  category?: ResourceCategory;
};

export const IDEA_STATUSES = ["seed", "exploring", "building", "parked", "shipped"] as const;

export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export const IDEA_CATEGORIES = ["app", "web", "mobile", "business", "other"] as const;

export type IdeaCategory = (typeof IDEA_CATEGORIES)[number];

export type Idea = {
  id: string;
  title: string;
  content: string;
  status: IdeaStatus;
  category: IdeaCategory;
  tags: string[];
  links: string[];
  createdAt: string;
};

export type IdeaCreateInput = {
  title: string;
  content: string;
  status: IdeaStatus;
  category: IdeaCategory;
  tags: string[];
  links: string[];
};

export type IdeaUpdateInput = Partial<IdeaCreateInput>;

export type Note = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NoteCreateInput = {
  title: string;
  content: string;
  tags: string[];
  projectId?: string | null;
};

export type NoteUpdateInput = Partial<NoteCreateInput>;

export type NoteListOptions = ListOptions & {
  q?: string;
  tag?: string;
  projectId?: string;
};

export const JOURNAL_KINDS = ["meeting", "task", "other"] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export type JournalEntry = {
  id: string;
  entryDate: string;
  kind: JournalKind;
  body: string;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type JournalEntryCreateInput = {
  entryDate?: string;
  kind: JournalKind;
  body: string;
  projectId?: string | null;
};

export type JournalEntryUpdateInput = Partial<JournalEntryCreateInput>;

export type WeekLogInput = {
  weekStart: string;
  timeZone?: string;
  projectId?: string;
};

export type WeekLogMeeting = {
  id: string;
  title: string;
  meetingAt: string;
  project: { id: string; name: string } | null;
};

export type WeekLogDay = {
  date: string;
  entries: JournalEntry[];
  meetings: WeekLogMeeting[];
  tickets: ActivityTicket[];
};

export type WeekLog = {
  weekStart: string;
  weekEnd: string;
  days: WeekLogDay[];
};

export type ListOptions = {
  limit?: number;
  offset?: number;
};

export type FlowStepKind = "page" | "ui" | "action" | "service" | "db" | "command" | "tool";

export type ProjectFlowStep = {
  kind: FlowStepKind;
  label: string;
  symbol?: string;
  file?: string;
  line?: number;
  input?: string;
  output?: string;
  inferred: boolean;
};

export type ProjectModule = {
  id: string;
  projectId: string;
  slug: string;
  name: string;
  description: string;
  dependsOn: string[];
  updatedAt: string;
};

export type ProjectModuleUpsertInput = Omit<ProjectModule, "id" | "projectId" | "updatedAt">;

export type ProjectFlow = {
  id: string;
  projectId: string;
  moduleSlug: string;
  slug: string;
  title: string;
  summary: string;
  steps: ProjectFlowStep[];
  commit: string | null;
  updatedAt: string;
};

export type ProjectFlowUpsertInput = Omit<ProjectFlow, "id" | "projectId" | "updatedAt">;

export type ProjectFlowSummary = Omit<ProjectFlow, "steps"> & { stepCount: number };

export type ProjectMap = {
  modules: ProjectModule[];
  flows: ProjectFlowSummary[];
};
