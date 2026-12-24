import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { McpAgent } from "agents/mcp";
import type { Env } from "./env.js";
import { createForgeSession } from "./forge-session.js";
import supabaseAuthHandler, { type ForgeMcpProps } from "./supabase-auth-handler.js";
import { createForgeServices } from "./services.js";
import {
  activityReportInput,
  adjustTicketTimeInput,
  addTicketCommentInput,
  createDocInput,
  createProjectInput,
  createNoteInput,
  createResourceInput,
  createTicketInput,
  createPostInput,
  createWorkLogInput,
  docIdInput,
  getProjectInput,
  getTicketInput,
  listDocCommentsInput,
  listDocsInput,
  listNotesInput,
  listPostsInput,
  listResourcesInput,
  listTicketTimeEntriesInput,
  listTicketsInput,
  listWorkLogsInput,
  moveTicketInput,
  nextTicketInput,
  noteIdInput,
  postIdInput,
  resolveDocCommentInput,
  resourceIdInput,
  shareDocInput,
  shareProjectInput,
  ticketIdInput,
  updateDocInput,
  updateNoteInput,
  updatePostInput,
  updateResourceInput,
  updateTicketInput,
  updateWorkLogInput,
  workLogIdInput,
} from "./tool-schemas.js";
import { toToolError, toToolResult } from "./tool-result.js";
import { createToolHandlers, type ToolHandlers } from "./tools.js";

export class ForgeMcp extends McpAgent<Env, Record<string, never>, ForgeMcpProps> {
  server = new McpServer({ name: "forge-mcp", version: "0.1.0" });

  async init() {
    const props = this.props;
    const session = createForgeSession({
      config: { url: this.env.SUPABASE_URL, anonKey: this.env.SUPABASE_PUBLISHABLE_KEY },
      seedRefreshToken: props?.supabaseRefreshToken ?? this.env.FORGE_REFRESH_TOKEN,
      initialAccessToken: props?.supabaseAccessToken,
      initialExpiresAt: props?.supabaseExpiresAt,
      store: {
        get: (key) => this.ctx.storage.get<string>(key),
        put: (key, value) => this.ctx.storage.put(key, value),
      },
    });

    const run = async (execute: (handlers: ToolHandlers) => Promise<unknown>) => {
      try {
        const accessToken = await session.getAccessToken();
        const services = createForgeServices(
          { url: this.env.SUPABASE_URL, anonKey: this.env.SUPABASE_PUBLISHABLE_KEY },
          accessToken,
        );
        return toToolResult(await execute(createToolHandlers(services)));
      } catch (error) {
        return toToolError(error);
      }
    };

    this.server.registerTool(
      "forge_list_projects",
      {
        description: "List Forge Dev Board projects.",
        inputSchema: {},
      },
      () => run((handlers) => handlers.listProjects()),
    );

    this.server.registerTool(
      "forge_get_project",
      {
        description: "Get a Forge project by id.",
        inputSchema: getProjectInput,
      },
      (args) => run((handlers) => handlers.getProject(args)),
    );

    this.server.registerTool(
      "forge_create_project",
      {
        description:
          "Create a Forge Dev Board project. Requires name (1 to 80 characters). description is optional (max 2000 characters) and defaults to empty; leave it empty if the user gave none. Use only what the user asked for: polish the wording, do not invent extra details. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: createProjectInput,
      },
      (args) => run((handlers) => handlers.createProject(args)),
    );

    this.server.registerTool(
      "forge_share_project",
      {
        description:
          "Enable, disable, or regenerate the single public link (/s/p/[token]) of a Forge project. It lists only the project's docs that are already shared with forge_share_doc, never its private docs or tickets. enabled=false stops the project link; each doc keeps its own link. Result includes forgeUrl (and shareUrl when enabled): give them to the user.",
        inputSchema: shareProjectInput,
      },
      (args) => run((handlers) => handlers.shareProject(args)),
    );

    this.server.registerTool(
      "forge_delete_project",
      {
        description:
          "Delete a Forge project by id. Only empty projects can be deleted; delete its tickets first. Returns the deleted id. Cannot be undone.",
        inputSchema: getProjectInput,
      },
      (args) => run((handlers) => handlers.deleteProject(args)),
    );

    this.server.registerTool(
      "forge_list_tickets",
      {
        description:
          "List a project's tickets, optionally filtered by column. Ticket summaries include complexity, startDate, and dueDate.",
        inputSchema: listTicketsInput,
      },
      (args) => run((handlers) => handlers.listTickets(args)),
    );

    this.server.registerTool(
      "forge_next_ticket",
      {
        description:
          "Get the best pending todo ticket with its planning fields, project, comments, and the tickets already in progress.",
        inputSchema: nextTicketInput,
      },
      (args) => run((handlers) => handlers.nextTicket(args)),
    );

    this.server.registerTool(
      "forge_get_ticket",
      {
        description: "Get a ticket with its planning fields and comment thread.",
        inputSchema: getTicketInput,
      },
      (args) => run((handlers) => handlers.getTicket(args)),
    );

    this.server.registerTool(
      "forge_activity_report",
      {
        description:
          "Summarize ticket activity and work logs in a rolling window (default 7 days) with optional project and column filters. Returns { from, to, days, window, summary, tickets, workLogs }.",
        inputSchema: activityReportInput,
      },
      (args) => run((handlers) => handlers.activityReport(args)),
    );

    this.server.registerTool(
      "forge_create_ticket",
      {
        description:
          "Create a Dev Board ticket. Requires projectId and title. Write title and description only from what the user asked for: polish the wording, but do not invent acceptance criteria, platforms, test steps, or extra requirements. description defaults to empty, column to backlog, and priority to med. responsibleName is optional free text (max 120 characters). Optional planning fields are complexity (low, medium, high), startDate, and dueDate; dates require ISO 8601 timestamps with an explicit offset, and startDate must not follow dueDate. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: createTicketInput,
      },
      (args) => run((handlers) => handlers.createTicket(args)),
    );

    this.server.registerTool(
      "forge_move_ticket",
      {
        description:
          "Move a ticket to a column. Optional handoff: branch, prUrl, clearBranch, clearPrUrl. Moving to in_progress or validation starts the timer inside move_dev_board_ticket.",
        inputSchema: moveTicketInput,
      },
      (args) => run((handlers) => handlers.moveTicket(args)),
    );

    this.server.registerTool(
      "forge_update_ticket",
      {
        description:
          "Update branch, prUrl, responsibleName, or planning fields. Supported fields are branch, prUrl, clearBranch, clearPrUrl, responsibleName, clearResponsible, complexity, startDate, dueDate, clearStartDate, clearDueDate, and clearComplexity. Complexity is low, medium, or high; dates require ISO 8601 timestamps with an explicit offset. Omitted planning fields are preserved. At least one supported field is required. Does not change title, description, or priority.",
        inputSchema: updateTicketInput,
      },
      (args) => run((handlers) => handlers.updateTicket(args)),
    );

    this.server.registerTool(
      "forge_delete_ticket",
      {
        description: "Delete a Forge ticket by id. Returns the deleted id. Cannot be undone.",
        inputSchema: ticketIdInput,
      },
      (args) => run((handlers) => handlers.deleteTicket(args)),
    );

    this.server.registerTool(
      "forge_add_ticket_comment",
      {
        description:
          "Add a comment to a ticket. The author is always agent. body is 1 to 5000 characters. Use only what the user asked for: polish the wording, do not invent extra details.",
        inputSchema: addTicketCommentInput,
      },
      (args) => run((handlers) => handlers.addTicketComment(args)),
    );

    this.server.registerTool(
      "forge_pause_ticket",
      {
        description: "Pause the timer of an in-progress or validation ticket.",
        inputSchema: ticketIdInput,
      },
      (args) => run((handlers) => handlers.pauseTicket(args)),
    );

    this.server.registerTool(
      "forge_resume_ticket",
      {
        description: "Resume the timer of a paused in-progress or validation ticket.",
        inputSchema: ticketIdInput,
      },
      (args) => run((handlers) => handlers.resumeTicket(args)),
    );

    this.server.registerTool(
      "forge_list_ticket_time_entries",
      {
        description:
          "List a ticket's time sessions, newest first. Each entry has id (entryId), startedAt, endedAt, and durationMs. Use the entry id with forge_adjust_ticket_time updateEntry or deleteEntry.",
        inputSchema: listTicketTimeEntriesInput,
      },
      (args) => run((handlers) => handlers.listTicketTimeEntries(args)),
    );

    this.server.registerTool(
      "forge_adjust_ticket_time",
      {
        description:
          "Fix logged time on a ticket. Provide exactly one of: set (rewrite the last closed session), setTotal (set the logged total; only when the ticket has no time entries), removeLast (delete the last closed session, true), stopAt (stop the running session at 'now' or an ISO 8601 time), stopWith (stop the running session now, logging that duration even when longer than the elapsed time; the session start moves back), add (log a manual session in any column, even from 0m; optional date YYYY-MM-DD or endedAt ISO 8601, never in the future; defaults to now), updateEntry ({ entryId, duration } to rewrite one session by id; 0m removes it), deleteEntry (delete one session by id). Durations need a unit, like 0m, 30m, 90m, 1h30m, or 2h. Get entry ids from forge_list_ticket_time_entries. Every change adds an audit comment.",
        inputSchema: adjustTicketTimeInput,
      },
      (args) => run((handlers) => handlers.adjustTicketTime(args)),
    );

    this.server.registerTool(
      "forge_list_resources",
      {
        description:
          "List saved Forge resources (links), newest first. Optional category (docs, git, tool, article, other). Pass limit to page; offset requires limit. Without limit, returns every resource.",
        inputSchema: listResourcesInput,
      },
      (args) => run((handlers) => handlers.listResources(args)),
    );

    this.server.registerTool(
      "forge_get_resource",
      {
        description: "Get a Forge resource by id.",
        inputSchema: resourceIdInput,
      },
      (args) => run((handlers) => handlers.getResource(args)),
    );

    this.server.registerTool(
      "forge_create_resource",
      {
        description:
          "Save a Forge resource. Requires title (min 2 characters), url, category (docs, git, tool, article, other), and description (5 to 200 characters). tags defaults to empty. Use only what the user asked for: polish the wording, do not invent extra details. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: createResourceInput,
      },
      (args) => run((handlers) => handlers.createResource(args)),
    );

    this.server.registerTool(
      "forge_update_resource",
      {
        description:
          "Update a Forge resource. Supported fields are title, url, category, description, tags (replaces all tags), addTags (added to current tags, no duplicates), and removeTags (removed after addTags). Do not combine tags with addTags or removeTags. At least one field is required. Use only what the user asked for: polish the wording, do not invent extra details. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: updateResourceInput,
      },
      (args) => run((handlers) => handlers.updateResource(args)),
    );

    this.server.registerTool(
      "forge_delete_resource",
      {
        description: "Delete a Forge resource by id. Returns the deleted id. Cannot be undone.",
        inputSchema: resourceIdInput,
      },
      (args) => run((handlers) => handlers.deleteResource(args)),
    );

    this.server.registerTool(
      "forge_list_docs",
      {
        description:
          "Search Forge Docs & Specs, ordered by updatedAt descending. Filters: q (matches title, content, and exact tag), tag (exact, lowercase), projectId, kind (note|spec|meeting|decision), status (draft|in_review|approved). Pass limit to page; offset requires limit.",
        inputSchema: listDocsInput,
      },
      (args) => run((handlers) => handlers.listDocs(args)),
    );

    this.server.registerTool(
      "forge_get_doc",
      {
        description: "Get a Forge doc by id.",
        inputSchema: docIdInput,
      },
      (args) => run((handlers) => handlers.getDoc(args)),
    );

    this.server.registerTool(
      "forge_create_doc",
      {
        description:
          "Create a Forge doc (note, spec, meeting, or decision). Requires title (2 to 200 characters) and content (markdown, up to 100000 characters). kind defaults to note; status defaults to draft when kind is spec and null otherwise. tags defaults to empty and is stored lowercase. Never store secrets, tokens, or credentials. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: createDocInput,
      },
      (args) => run((handlers) => handlers.createDoc(args)),
    );

    this.server.registerTool(
      "forge_update_doc",
      {
        description:
          "Update a Forge doc. Supported fields: title, content, kind (note|spec|meeting|decision), status (draft|in_review|approved|null), tags (replaces all tags), addTags, removeTags, and projectId (null unlinks). Do not combine tags with addTags or removeTags. At least one field is required. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: updateDocInput,
      },
      (args) => run((handlers) => handlers.updateDoc(args)),
    );

    this.server.registerTool(
      "forge_delete_doc",
      {
        description: "Delete a Forge doc by id. Returns the deleted id. Cannot be undone.",
        inputSchema: docIdInput,
      },
      (args) => run((handlers) => handlers.deleteDoc(args)),
    );

    this.server.registerTool(
      "forge_share_doc",
      {
        description:
          "Enable, disable, or regenerate the public read-only share link (/s/[token]) for a Forge doc. Setting enabled=true generates a 48-char hex token if needed (or rotates it when regenerate=true). Setting enabled=false invalidates the public link immediately. commentsEnabled (only with enabled=true) turns reader comments on or off: while off, readers neither see nor write them; the owner keeps the existing ones. Omit it to leave it as it is. Result includes forgeUrl (and shareUrl when enabled): give them to the user.",
        inputSchema: shareDocInput,
      },
      (args) => run((handlers) => handlers.shareDoc(args)),
    );

    this.server.registerTool(
      "forge_list_doc_comments",
      {
        description: "List review comments on a Forge doc, oldest first. sectionTitle is the heading the comment is about (sectionId is its anchor); both are null when it is about the whole doc.",
        inputSchema: listDocCommentsInput,
      },
      (args) => run((handlers) => handlers.listDocComments(args)),
    );

    this.server.registerTool(
      "forge_resolve_doc_comment",
      {
        description:
          "Resolve (resolved=true, default) or reopen (resolved=false) a review comment on a Forge doc.",
        inputSchema: resolveDocCommentInput,
      },
      (args) => run((handlers) => handlers.resolveDocComment(args)),
    );

    this.server.registerTool(
      "forge_list_notes",
      {
        description:
          "Alias for forge_list_docs. Search the Forge notes/docs knowledge base, ordered by updatedAt descending.",
        inputSchema: listNotesInput,
      },
      (args) => run((handlers) => handlers.listNotes(args)),
    );

    this.server.registerTool(
      "forge_get_note",
      {
        description: "Get a Forge note by id.",
        inputSchema: noteIdInput,
      },
      (args) => run((handlers) => handlers.getNote(args)),
    );

    this.server.registerTool(
      "forge_create_note",
      {
        description:
          "Save a Forge note. Requires title (2 to 200 characters) and content (markdown, up to 100000 characters). tags defaults to empty and is stored lowercase; put library versions in tags (for example rn-0.76). projectId is optional: omit it for global knowledge, set it only when the user names the project. Never store secrets, tokens, or credentials. Use only what the user asked for: polish the wording, do not invent extra details. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: createNoteInput,
      },
      (args) => run((handlers) => handlers.createNote(args)),
    );

    this.server.registerTool(
      "forge_update_note",
      {
        description:
          "Update a Forge note. Supported fields are title, content, tags (replaces all tags), addTags (added to current tags, no duplicates), removeTags (removed after addTags), and projectId (null unlinks the project). Do not combine tags with addTags or removeTags. At least one field is required. Use only what the user asked for: polish the wording, do not invent extra details. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: updateNoteInput,
      },
      (args) => run((handlers) => handlers.updateNote(args)),
    );

    this.server.registerTool(
      "forge_delete_note",
      {
        description: "Delete a Forge note by id. Returns the deleted id. Cannot be undone.",
        inputSchema: noteIdInput,
      },
      (args) => run((handlers) => handlers.deleteNote(args)),
    );

    this.server.registerTool(
      "forge_list_work_logs",
      {
        description:
          "List Forge work log entries (off-ticket activities like meetings, reviews, support, milestones), newest first. Optional filters: from, to, kind, projectId, participant, q, limit, offset (offset requires limit).",
        inputSchema: listWorkLogsInput,
      },
      (args) => run((handlers) => handlers.listWorkLogs(args)),
    );

    this.server.registerTool(
      "forge_create_work_log",
      {
        description:
          "Create a Forge work log entry for off-ticket work (meetings, reviews, support, milestones, other). Requires summary (2-240 chars). Optional: kind (default other), projectId, durationMinutes (1-1440), participants (normalized lowercase), notes (markdown, max 20000), occurredAt (ISO 8601, not in the future). Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: createWorkLogInput,
      },
      (args) => run((handlers) => handlers.createWorkLog(args)),
    );

    this.server.registerTool(
      "forge_update_work_log",
      {
        description:
          "Update a Forge work log entry by workLogId. Supported fields: summary, kind, projectId (null unlinks), durationMinutes (null clears), participants (replaces all), addParticipants, removeParticipants, notes (null clears), occurredAt (not in the future). Do not combine participants with addParticipants or removeParticipants. At least one field is required. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: updateWorkLogInput,
      },
      (args) => run((handlers) => handlers.updateWorkLog(args)),
    );

    this.server.registerTool(
      "forge_delete_work_log",
      {
        description: "Delete a Forge work log entry by workLogId. Returns the deleted id. Cannot be undone.",
        inputSchema: workLogIdInput,
      },
      (args) => run((handlers) => handlers.deleteWorkLog(args)),
    );

    this.server.registerTool(
      "forge_list_posts",
      {
        description:
          "List TikTok posts of the Forge content calendar as summaries (no caption or notes), earliest date first. Optional filters: account (e.g. @name), status (idea, scheduled, published), from and to (YYYY-MM-DD, inclusive), q (searches title, caption, keyword, and notes), descending, limit, offset (offset requires limit). Use forge_get_post for the full text.",
        inputSchema: listPostsInput,
      },
      (args) => run((handlers) => handlers.listPosts(args)),
    );

    this.server.registerTool(
      "forge_get_post",
      {
        description:
          "Get one TikTok post by postId with every field, including postTitle, caption, pinnedComment, and notes. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: postIdInput,
      },
      (args) => run((handlers) => handlers.getPost(args)),
    );

    this.server.registerTool(
      "forge_create_post",
      {
        description:
          "Create a TikTok post in the Forge content calendar. Requires title (internal topic, 2-240 chars) and account. isScheduled false = idea, true = made and scheduled (needs scheduledOn). Published is automatic when the date passes; it cannot be set. scheduledOn is YYYY-MM-DD and scheduledTime is HH:MM, both Lima local time. Text to copy: postTitle, caption, pinnedComment (kept exactly as written, with line breaks and emojis). Other: format (carousel, video, both), assetPath (file to upload), music, keyword, context, sourceUrl, pillar, category, goal, blogStatus (none, pending, published), notes (markdown), views, likes, comments, shares. Before creating, check with forge_list_posts that the topic does not exist. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: createPostInput,
      },
      (args) => run((handlers) => handlers.createPost(args)),
    );

    this.server.registerTool(
      "forge_update_post",
      {
        description:
          "Update a TikTok post by postId. Send only the fields to change; null clears an optional field. isScheduled false = idea, true = made and scheduled (needs scheduledOn). Published is automatic when the date passes; it cannot be set. scheduledOn is YYYY-MM-DD and scheduledTime is HH:MM, both Lima local time. Text to copy: postTitle, caption, pinnedComment (kept exactly as written, with line breaks and emojis). Other: format (carousel, video, both), assetPath (file to upload), music, keyword, context, sourceUrl, pillar, category, goal, blogStatus (none, pending, published), notes (markdown), views, likes, comments, shares. At least one field is required. Result includes forgeUrl: give it to the user as the Forge link.",
        inputSchema: updatePostInput,
      },
      (args) => run((handlers) => handlers.updatePost(args)),
    );

    this.server.registerTool(
      "forge_delete_post",
      {
        description:
          "Delete a TikTok post by postId. Returns the deleted id. Cannot be undone.",
        inputSchema: postIdInput,
      },
      (args) => run((handlers) => handlers.deletePost(args)),
    );
  }
}

export default new OAuthProvider({
  apiRoute: "/mcp",
  apiHandler: ForgeMcp.serve("/mcp"),
  defaultHandler: supabaseAuthHandler,
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/token",
  clientRegistrationEndpoint: "/register",
});
