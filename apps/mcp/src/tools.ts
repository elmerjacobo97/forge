import {
  buildActivityReport,
  docForgeUrl,
  docShareUrl,
  enrichWorkLogs,
  groupActivity,
  parseTicketTimeAdjustInput,
  postForgeUrl,
  projectForgeUrl,
  projectShareUrl,
  resolveReportWindow,
  resourceForgeUrl,
  ticketForgeUrl,
  toPostSummary,
  toTicketSummary,
  workLogForgeUrl,
} from "@forge/core";
import type {
  ActivityReport,
  ColumnId,
  DocComment,
  NextTicketContext,
  Note,
  NoteCreateInput,
  NoteListOptions,
  NoteUpdateInput,
  Post,
  PostCreateInput,
  PostListOptions,
  PostSummary,
  PostUpdateInput,
  Project,
  ProjectCreateInput,
  Resource,
  ResourceCategory,
  ResourceCreateInput,
  ResourceUpdateInput,
  Ticket,
  TicketComment,
  TicketCreateInput,
  TicketTimeEntry,
  TicketUpdateInput,
  WorkLog,
  WorkLogCreateInput,
  WorkLogListOptions,
  WorkLogUpdateInput,
} from "@forge/core";
import type { ForgeServices } from "./services.js";

type WithForgeUrl<T> = T & { forgeUrl: string };

type WithShareUrls<T> = WithForgeUrl<T> & { shareUrl?: string };

const withProjectUrl = (project: Project): WithShareUrls<Project> => {
  const shareUrl = projectShareUrl(project);
  return {
    ...project,
    forgeUrl: projectForgeUrl(project),
    ...(shareUrl ? { shareUrl } : {}),
  };
};

const withTicketUrl = (ticket: Ticket): WithForgeUrl<Ticket> => ({
  ...ticket,
  forgeUrl: ticketForgeUrl(ticket),
});

const withResourceUrl = (resource: Resource): WithForgeUrl<Resource> => ({
  ...resource,
  forgeUrl: resourceForgeUrl(resource),
});

type WithDocUrls = WithShareUrls<Note>;

const withDocUrl = (note: Note): WithDocUrls => {
  const shareUrl = docShareUrl(note);
  return {
    ...note,
    forgeUrl: docForgeUrl(note),
    ...(shareUrl ? { shareUrl } : {}),
  };
};

const withWorkLogUrl = (workLog: WorkLog): WithForgeUrl<WorkLog> => ({
  ...workLog,
  forgeUrl: workLogForgeUrl(workLog),
});

const withPostUrl = (post: Post): WithForgeUrl<Post> => ({
  ...post,
  forgeUrl: postForgeUrl(post),
});

export interface TicketReportArgs {
  days: number;
  since?: string;
  until?: string;
  projectId?: string;
  columns?: ColumnId[];
}

type TicketHandoffFields = Pick<
  TicketUpdateInput,
  "branch" | "prUrl" | "clearBranch" | "clearPrUrl" | "responsibleName" | "clearResponsible"
>;
type TicketUpdateFields = TicketHandoffFields &
  Pick<
    TicketUpdateInput,
    "startDate" | "dueDate" | "complexity" | "clearStartDate" | "clearDueDate" | "clearComplexity"
  >;

function ticketUpdateFields(input: TicketUpdateFields): TicketUpdateInput {
  return {
    ...(input.branch !== undefined ? { branch: input.branch } : {}),
    ...(input.prUrl !== undefined ? { prUrl: input.prUrl } : {}),
    ...(input.clearBranch !== undefined ? { clearBranch: input.clearBranch } : {}),
    ...(input.clearPrUrl !== undefined ? { clearPrUrl: input.clearPrUrl } : {}),
    ...(input.responsibleName !== undefined ? { responsibleName: input.responsibleName } : {}),
    ...(input.clearResponsible !== undefined ? { clearResponsible: input.clearResponsible } : {}),
    ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
    ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
    ...(input.complexity !== undefined ? { complexity: input.complexity } : {}),
    ...(input.clearStartDate !== undefined ? { clearStartDate: input.clearStartDate } : {}),
    ...(input.clearDueDate !== undefined ? { clearDueDate: input.clearDueDate } : {}),
    ...(input.clearComplexity !== undefined ? { clearComplexity: input.clearComplexity } : {}),
  };
}

export interface ResourceListArgs {
  limit?: number;
  offset?: number;
  category?: ResourceCategory;
}

export type ResourceUpdateArgs = Partial<ResourceCreateInput> & {
  resourceId: string;
  addTags?: string[];
  removeTags?: string[];
};

export type NoteUpdateArgs = NoteUpdateInput & {
  noteId: string;
  addTags?: string[];
  removeTags?: string[];
};

export function createToolHandlers(services: ForgeServices) {
  async function updateNote({
    noteId,
    addTags,
    removeTags,
    ...fields
  }: NoteUpdateArgs): Promise<WithDocUrls> {
    if (addTags === undefined && removeTags === undefined) {
      return withDocUrl(await services.notes.update(noteId, fields));
    }

    const current = await services.notes.get(noteId);
    const tags = new Set([...current.tags, ...(addTags ?? [])]);
    for (const tag of removeTags ?? []) tags.delete(tag);
    return withDocUrl(await services.notes.update(noteId, { ...fields, tags: [...tags] }));
  }

  async function updateResource({
    resourceId,
    addTags,
    removeTags,
    ...fields
  }: ResourceUpdateArgs): Promise<WithForgeUrl<Resource>> {
    const update: ResourceUpdateInput = fields;
    if (addTags === undefined && removeTags === undefined) {
      return withResourceUrl(await services.resources.update(resourceId, update));
    }

    const current = await services.resources.get(resourceId);
    const tags = new Set([...current.tags, ...(addTags ?? [])]);
    for (const tag of removeTags ?? []) tags.delete(tag);
    return withResourceUrl(
      await services.resources.update(resourceId, { ...update, tags: [...tags] }),
    );
  }

  async function activityReport(input: TicketReportArgs): Promise<ActivityReport> {
    const window = resolveReportWindow({
      days: input.days,
      since: input.since,
      until: input.until,
    });

    const projects = input.projectId
      ? [await services.projects.get(input.projectId)]
      : await services.projects.list();

    const tickets: Ticket[] = [];
    for (const project of projects) {
      tickets.push(...(await services.board.list(project.id)));
    }

    const [events, comments, rawWorkLogs] = await Promise.all([
      services.activity.listEvents(window.from, window.to),
      services.activity.listCommentsInRange(window.from, window.to),
      services.activity.listWorkLogsInRange(window.from, window.to, input.projectId),
    ]);

    return buildActivityReport({
      window,
      tickets: groupActivity({ tickets, projects, events, comments, columns: input.columns }),
      workLogs: enrichWorkLogs({
        workLogs: rawWorkLogs,
        projects,
        projectId: input.projectId,
      }),
    });
  }

  return {
    listProjects: (): Promise<Project[]> => services.projects.list(),

    getProject: async ({ projectId }: { projectId: string }): Promise<WithShareUrls<Project>> =>
      withProjectUrl(await services.projects.get(projectId)),

    createProject: async (input: ProjectCreateInput): Promise<WithShareUrls<Project>> =>
      withProjectUrl(await services.projects.create(input)),

    shareProject: async ({
      projectId,
      enabled,
      regenerate,
    }: {
      projectId: string;
      enabled: boolean;
      regenerate?: boolean;
    }): Promise<WithShareUrls<Project>> =>
      withProjectUrl(
        enabled
          ? await services.projects.enableShare(projectId, { regenerate })
          : await services.projects.disableShare(projectId),
      ),

    deleteProject: async ({ projectId }: { projectId: string }): Promise<{ id: string }> => {
      await services.projects.delete(projectId);
      return { id: projectId };
    },

    listTickets: async ({ projectId, column }: { projectId: string; column?: ColumnId }) =>
      (await services.board.list(projectId, column)).map(toTicketSummary),

    nextTicket: ({ projectId }: { projectId?: string } = {}): Promise<NextTicketContext> =>
      services.board.next({ projectId }),

    getTicket: async ({
      ticketId,
    }: {
      ticketId: string;
    }): Promise<{ ticket: WithForgeUrl<Ticket>; comments: TicketComment[] }> => ({
      ticket: withTicketUrl(await services.board.get(ticketId)),
      comments: await services.board.listComments(ticketId),
    }),

    activityReport,

    listResources: (args: ResourceListArgs): Promise<Resource[]> => services.resources.list(args),

    getResource: async ({ resourceId }: { resourceId: string }): Promise<WithForgeUrl<Resource>> =>
      withResourceUrl(await services.resources.get(resourceId)),

    createResource: async (input: ResourceCreateInput): Promise<WithForgeUrl<Resource>> =>
      withResourceUrl(await services.resources.create(input)),

    updateResource,

    deleteResource: async ({ resourceId }: { resourceId: string }): Promise<{ id: string }> => {
      await services.resources.delete(resourceId);
      return { id: resourceId };
    },

    listNotes: (args: NoteListOptions): Promise<Note[]> => services.notes.list(args),

    getNote: async ({ noteId }: { noteId: string }): Promise<WithDocUrls> =>
      withDocUrl(await services.notes.get(noteId)),

    createNote: async (input: NoteCreateInput): Promise<WithDocUrls> =>
      withDocUrl(await services.notes.create(input)),

    updateNote,

    deleteNote: async ({ noteId }: { noteId: string }): Promise<{ id: string }> => {
      await services.notes.delete(noteId);
      return { id: noteId };
    },

    listDocs: (args: NoteListOptions): Promise<Note[]> => services.notes.list(args),

    getDoc: async ({ noteId }: { noteId: string }): Promise<WithDocUrls> =>
      withDocUrl(await services.notes.get(noteId)),

    createDoc: async (input: NoteCreateInput): Promise<WithDocUrls> =>
      withDocUrl(await services.notes.create(input)),

    updateDoc: updateNote,

    deleteDoc: async ({ noteId }: { noteId: string }): Promise<{ id: string }> => {
      await services.notes.delete(noteId);
      return { id: noteId };
    },

    shareDoc: async ({
      noteId,
      enabled,
      regenerate,
      commentsEnabled,
    }: {
      noteId: string;
      enabled: boolean;
      regenerate?: boolean;
      commentsEnabled?: boolean;
    }): Promise<WithDocUrls> =>
      withDocUrl(
        enabled
          ? await services.notes.enableShare(noteId, { regenerate, commentsEnabled })
          : await services.notes.disableShare(noteId),
      ),

    listDocComments: ({ noteId }: { noteId: string }): Promise<DocComment[]> =>
      services.notes.listComments(noteId),

    resolveDocComment: ({
      commentId,
      resolved = true,
    }: {
      commentId: string;
      resolved?: boolean;
    }): Promise<DocComment> => services.notes.resolveComment(commentId, resolved),

    createTicket: async (
      input: TicketCreateInput,
    ): Promise<WithForgeUrl<Ticket> & { projectName: string }> => {
      const project = await services.projects.get(input.projectId);
      const ticket = withTicketUrl(await services.board.create(input));
      return { ...ticket, projectName: project.name };
    },

    moveTicket: async (
      input: { ticketId: string; column: ColumnId } & TicketHandoffFields,
    ): Promise<WithForgeUrl<Ticket>> =>
      withTicketUrl(
        await services.board.move({
          id: input.ticketId,
          column: input.column,
          ...ticketUpdateFields(input),
        }),
      ),

    updateTicket: async ({
      ticketId,
      ...fields
    }: { ticketId: string } & TicketUpdateFields): Promise<WithForgeUrl<Ticket>> =>
      withTicketUrl(await services.board.update(ticketId, ticketUpdateFields(fields))),

    deleteTicket: async ({ ticketId }: { ticketId: string }): Promise<{ id: string }> => {
      await services.board.delete(ticketId);
      return { id: ticketId };
    },

    addTicketComment: ({
      ticketId,
      body,
    }: {
      ticketId: string;
      body: string;
    }): Promise<TicketComment> => services.board.addComment(ticketId, body, "agent"),

    pauseTicket: ({ ticketId }: { ticketId: string }): Promise<Ticket> =>
      services.board.pauseTimer(ticketId),

    resumeTicket: ({ ticketId }: { ticketId: string }): Promise<Ticket> =>
      services.board.resumeTimer(ticketId),

    listTicketTimeEntries: ({ ticketId }: { ticketId: string }): Promise<TicketTimeEntry[]> =>
      services.board.listTimeEntries(ticketId),

    adjustTicketTime: async ({
      ticketId,
      ...fields
    }: {
      ticketId: string;
      set?: string;
      setTotal?: string;
      removeLast?: boolean;
      stopAt?: string;
      stopWith?: string;
      add?: string;
      date?: string;
      endedAt?: string;
      updateEntry?: { entryId: string; duration: string };
      deleteEntry?: string;
    }): Promise<Ticket> => {
      const input = parseTicketTimeAdjustInput({
        id: ticketId,
        ...fields,
        removeLast: fields.removeLast || undefined,
      });
      if ("error" in input) throw new Error(input.error);
      return services.board.adjustTime(input);
    },

    listWorkLogs: (input: WorkLogListOptions): Promise<WorkLog[]> => services.workLogs.list(input),

    createWorkLog: async (input: WorkLogCreateInput): Promise<WithForgeUrl<WorkLog>> =>
      withWorkLogUrl(await services.workLogs.create(input)),

    updateWorkLog: async ({
      workLogId,
      ...input
    }: { workLogId: string } & WorkLogUpdateInput): Promise<WithForgeUrl<WorkLog>> =>
      withWorkLogUrl(await services.workLogs.update(workLogId, input)),

    deleteWorkLog: async ({ workLogId }: { workLogId: string }): Promise<{ id: string }> => {
      await services.workLogs.delete(workLogId);
      return { id: workLogId };
    },

    listPosts: async (input: PostListOptions): Promise<PostSummary[]> =>
      (await services.posts.list(input)).map(toPostSummary),

    getPost: async ({ postId }: { postId: string }): Promise<WithForgeUrl<Post>> =>
      withPostUrl(await services.posts.get(postId)),

    createPost: async (input: PostCreateInput): Promise<WithForgeUrl<Post>> =>
      withPostUrl(await services.posts.create(input)),

    updatePost: async ({
      postId,
      ...input
    }: { postId: string } & PostUpdateInput): Promise<WithForgeUrl<Post>> =>
      withPostUrl(await services.posts.update(postId, input)),

    deletePost: async ({ postId }: { postId: string }): Promise<{ id: string }> => {
      await services.posts.delete(postId);
      return { id: postId };
    },
  };
}

export type ToolHandlers = ReturnType<typeof createToolHandlers>;
