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
  shareToken: string | null;
  sharedAt: string | null;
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

export interface TicketTimeEntry {
  id: string;
  ticketId: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
}

export type TicketTimeAdjustInput =
  | { id: string; set: number }
  | { id: string; setTotal: number }
  | { id: string; removeLast: true }
  | { id: string; stopAt: string }
  | { id: string; stopWith: number }
  | { id: string; add: number; endedAt?: string }
  | { id: string; updateEntry: { entryId: string; durationMs: number } }
  | { id: string; deleteEntry: string };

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

export type ActivityReportSummary = {
  ticketCount: number;
  workLogCount: number;
  workLogMinutes: number;
};

export type ActivityReport = {
  from: string;
  to: string;
  days: number;
  window?: { from: string; to: string; days: number };
  summary?: ActivityReportSummary;
  tickets: ActivityTicket[];
  workLogs?: ActivityWorkLog[];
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

export const DOC_KINDS = ["note", "spec", "meeting", "decision"] as const;
export type DocKind = (typeof DOC_KINDS)[number];

export const DOC_STATUSES = ["draft", "in_review", "approved"] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  projectId: string | null;
  kind: DocKind;
  status: DocStatus | null;
  shareToken: string | null;
  sharedAt: string | null;
  /** While off, readers of the shared link neither see nor write comments. */
  commentsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type Doc = Note;

export interface NoteCreateInput {
  title: string;
  content: string;
  tags: string[];
  projectId?: string | null;
  kind?: DocKind;
  status?: DocStatus | null;
}

export type NoteUpdateInput = Partial<NoteCreateInput>;

export interface NoteListOptions extends ListOptions {
  q?: string;
  tag?: string;
  projectId?: string;
  kind?: DocKind;
  status?: DocStatus;
}

export interface DocComment {
  id: string;
  noteId: string;
  authorName: string;
  body: string;
  /** Heading the comment is about; both are null for a comment on the whole doc. */
  sectionId: string | null;
  sectionTitle: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface SharedDoc {
  id: string;
  title: string;
  content: string;
  kind: DocKind;
  status: DocStatus | null;
  tags: string[];
  projectName: string | null;
  updatedAt: string;
  commentsEnabled: boolean;
  comments: Omit<DocComment, "noteId">[];
}

export interface DocSection {
  id: string;
  title: string;
}

export interface SharedDocCommentInput {
  authorName: string;
  body: string;
  section?: DocSection;
}

export interface DocShareOptions {
  regenerate?: boolean;
  /** Left as it is when omitted. */
  commentsEnabled?: boolean;
}

export interface SharedProjectDoc {
  shareToken: string;
  title: string;
  kind: DocKind;
  status: DocStatus | null;
  updatedAt: string;
}

export interface SharedProject {
  name: string;
  docs: SharedProjectDoc[];
}

export const WORK_LOG_KINDS = ["meeting", "review", "support", "milestone", "other"] as const;
export type WorkLogKind = (typeof WORK_LOG_KINDS)[number];

export interface WorkLog {
  id: string;
  projectId: string | null;
  summary: string;
  kind: WorkLogKind;
  durationMinutes: number | null;
  participants: string[];
  notes: string | null;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityWorkLog extends WorkLog {
  project: { id: string; name: string } | null;
}

export interface WorkLogCreateInput {
  summary: string;
  kind?: WorkLogKind;
  projectId?: string | null;
  durationMinutes?: number | null;
  participants?: string[];
  notes?: string | null;
  occurredAt?: string;
}

export interface WorkLogUpdateInput {
  summary?: string;
  kind?: WorkLogKind;
  projectId?: string | null;
  durationMinutes?: number | null;
  participants?: string[];
  addParticipants?: string[];
  removeParticipants?: string[];
  notes?: string | null;
  occurredAt?: string;
}

export interface WorkLogListOptions extends ListOptions {
  from?: string;
  to?: string;
  kind?: WorkLogKind;
  projectId?: string;
  participant?: string;
  q?: string;
}

export type ListOptions = {
  limit?: number;
  offset?: number;
};

export const POST_FORMATS = ["carousel", "video", "both"] as const;
export type PostFormat = (typeof POST_FORMATS)[number];

export const POST_STATUSES = ["idea", "scheduled", "published"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const POST_BLOG_STATUSES = ["none", "pending", "published"] as const;
export type PostBlogStatus = (typeof POST_BLOG_STATUSES)[number];

/** Everything a caller can write. `scheduledOn` is YYYY-MM-DD and `scheduledTime` is HH:MM, both local. */
export interface PostFields {
  title: string;
  account: string;
  isScheduled: boolean;
  scheduledOn: string | null;
  scheduledTime: string | null;
  format: PostFormat | null;
  postTitle: string | null;
  caption: string | null;
  pinnedComment: string | null;
  assetPath: string | null;
  music: string | null;
  keyword: string | null;
  context: string | null;
  sourceUrl: string | null;
  pillar: string | null;
  category: string | null;
  goal: string | null;
  blogStatus: PostBlogStatus;
  notes: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
}

export interface Post extends PostFields {
  id: string;
  /** Derived by the database: a scheduled post becomes published when its date passes. */
  status: PostStatus;
  createdAt: string;
  updatedAt: string;
}

/** What a list needs to choose a post, without its long texts. */
export type PostSummary = Pick<
  Post,
  | "id"
  | "title"
  | "status"
  | "account"
  | "scheduledOn"
  | "scheduledTime"
  | "format"
  | "keyword"
  | "assetPath"
>;

export type PostCreateInput = Pick<PostFields, "title" | "account"> & Partial<PostFields>;
export type PostUpdateInput = Partial<PostFields>;

export interface PostListOptions extends ListOptions {
  /** Latest date first. */
  descending?: boolean;
  account?: string;
  status?: PostStatus;
  from?: string;
  to?: string;
  q?: string;
}
