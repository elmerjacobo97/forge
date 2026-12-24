import {
  docForgeUrl,
  docShareUrl,
  postForgeUrl,
  projectForgeUrl,
  projectShareUrl,
  resourceForgeUrl,
  ticketForgeUrl,
  toPostSummary,
  workLogForgeUrl,
} from "@forge/core";
import type {
  DocComment,
  NextTicketContext,
  Note,
  Post,
  Project,
  Resource,
  Ticket,
  TicketComment,
  TicketTimeEntry,
  WorkLog,
} from "@forge/core";

function formatDuration(ms: number): string {
  if (ms < 0) ms = 0;
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatTimerSummary(ticket: Ticket): string {
  const logged = formatDuration(ticket.totalElapsedMs);
  if (ticket.timerStartedAt) {
    return `running (logged ${logged})`;
  }
  if (ticket.isPaused) {
    return `paused (logged ${logged})`;
  }
  return `stopped (logged ${logged})`;
}

export function formatTicketText(ticket: Ticket): string {
  return (
    `id:          ${ticket.id}\n` +
    `projectId:   ${ticket.projectId}\n` +
    `title:       ${ticket.title}\n` +
    `forge:       ${ticketForgeUrl(ticket)}\n` +
    `column:      ${ticket.column}\n` +
    `priority:    ${ticket.priority}\n` +
    `branch:      ${formatNullable(ticket.branch)}\n` +
    `prUrl:       ${formatNullable(ticket.prUrl)}\n` +
    `responsible: ${formatNullable(ticket.responsibleName)}\n` +
    `complexity:  ${formatNullable(ticket.complexity)}\n` +
    `startDate:   ${formatNullable(ticket.startDate)}\n` +
    `dueDate:     ${formatNullable(ticket.dueDate)}\n` +
    `description: ${ticket.description || "(none)"}\n` +
    `timer:       ${formatTimerSummary(ticket)}\n` +
    `createdAt:   ${ticket.createdAt}\n` +
    `lastMovedAt: ${ticket.lastMovedAt}`
  );
}

export function formatTicketListText(tickets: Ticket[]): string {
  if (tickets.length === 0) {
    return "No tickets.";
  }
  return tickets.map(formatTicketText).join("\n\n");
}

function withTicketForgeUrl(ticket: Ticket) {
  return { ...ticket, forgeUrl: ticketForgeUrl(ticket) };
}

export function formatTicketJson(ticket: Ticket): string {
  return `${JSON.stringify(withTicketForgeUrl(ticket), null, 2)}\n`;
}

export function formatTicketListJson(tickets: Ticket[]): string {
  return `${JSON.stringify(tickets.map(withTicketForgeUrl), null, 2)}\n`;
}

export function writeTicketOutput(ticket: Ticket, json: boolean): void {
  process.stdout.write(json ? formatTicketJson(ticket) : `${formatTicketText(ticket)}\n`);
}

export function writeTicketListOutput(tickets: Ticket[], json: boolean): void {
  process.stdout.write(json ? formatTicketListJson(tickets) : `${formatTicketListText(tickets)}\n`);
}

export function formatTimeEntryListText(entries: TicketTimeEntry[]): string {
  if (entries.length === 0) {
    return "No time entries.";
  }

  const rows = entries.map((entry) => [
    entry.id,
    entry.startedAt,
    entry.endedAt,
    formatDuration(entry.durationMs),
  ]);
  const headers = ["Entry ID", "Started At", "Ended At", "Duration"];
  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => row[index].length)),
  );
  const line = (values: string[]) =>
    values.map((value, index) => value.padEnd(widths[index])).join("  ");

  return [line(headers), line(widths.map((width) => "-".repeat(width))), ...rows.map(line)].join(
    "\n",
  );
}

export function formatTimeEntryListJson(entries: TicketTimeEntry[]): string {
  return `${JSON.stringify(entries, null, 2)}\n`;
}

export function writeTimeEntriesOutput(entries: TicketTimeEntry[], json: boolean): void {
  process.stdout.write(
    json ? formatTimeEntryListJson(entries) : `${formatTimeEntryListText(entries)}\n`,
  );
}

export function formatCommentText(comment: TicketComment): string {
  return (
    `id:        ${comment.id}\n` +
    `author:    ${comment.author}\n` +
    `body:      ${comment.body}\n` +
    `createdAt: ${comment.createdAt}`
  );
}

export function formatCommentListText(comments: TicketComment[]): string {
  if (comments.length === 0) {
    return "No comments.";
  }
  return comments.map(formatCommentText).join("\n\n");
}

export function formatCommentJson(comment: TicketComment): string {
  return `${JSON.stringify(comment, null, 2)}\n`;
}

export function formatCommentListJson(comments: TicketComment[]): string {
  return `${JSON.stringify(comments, null, 2)}\n`;
}

export function writeCommentOutput(comment: TicketComment, json: boolean): void {
  process.stdout.write(json ? formatCommentJson(comment) : `${formatCommentText(comment)}\n`);
}

export function writeCommentListOutput(comments: TicketComment[], json: boolean): void {
  process.stdout.write(
    json ? formatCommentListJson(comments) : `${formatCommentListText(comments)}\n`,
  );
}

export function formatNextContextText(context: NextTicketContext): string {
  const inProgressWarning =
    context.inProgress.length > 0 ? `${context.inProgress.length} ticket(s) in progress` : null;

  if (!context.ticket) {
    const lines = ["No pending tickets."];
    if (inProgressWarning) {
      lines.push(`In progress: ${inProgressWarning} (not eligible).`);
    }
    return lines.join("\n");
  }

  const projectLabel = context.project
    ? `${context.project.name} (${context.project.id})`
    : "(unknown)";
  const lines = [
    `ticket:      ${context.ticket.id}`,
    `title:       ${context.ticket.title}`,
    `project:     ${projectLabel}`,
    `column:      ${context.ticket.column}`,
    `priority:    ${context.ticket.priority}`,
    `responsible: ${formatNullable(context.ticket.responsibleName)}`,
    `complexity:  ${formatNullable(context.ticket.complexity)}`,
    `startDate:   ${formatNullable(context.ticket.startDate)}`,
    `dueDate:     ${formatNullable(context.ticket.dueDate)}`,
    `description: ${context.ticket.description || "(none)"}`,
    `comments:    ${context.comments.length}`,
  ];
  if (inProgressWarning) {
    lines.push(`inProgress:  ${inProgressWarning} (not eligible)`);
  }
  if (context.comments.length > 0) {
    lines.push("", "Comments:", formatCommentListText(context.comments));
  }
  return lines.join("\n");
}

export function formatNextContextJson(context: NextTicketContext): string {
  return `${JSON.stringify(context, null, 2)}\n`;
}

export function writeNextContextOutput(context: NextTicketContext, json: boolean): void {
  process.stdout.write(
    json ? formatNextContextJson(context) : `${formatNextContextText(context)}\n`,
  );
}

export function formatDeletedJson(id: string): string {
  return `${JSON.stringify({ deleted: true, id }, null, 2)}\n`;
}

export function writeDeletedOutput(entity: string, id: string, json: boolean): void {
  process.stdout.write(json ? formatDeletedJson(id) : `Deleted ${entity} ${id}\n`);
}

export function writeErrorOutput(message: string, json: boolean): void {
  if (json) {
    process.stderr.write(`${JSON.stringify({ error: { message } })}\n`);
    return;
  }
  process.stderr.write(`${message}\n`);
}

function shortenDescription(description: string, max = 80): string {
  if (!description) return "(none)";
  if (description.length <= max) return description;
  return `${description.slice(0, max - 1)}…`;
}

export function formatProjectText(project: Project): string {
  const shareUrl = projectShareUrl(project);
  return (
    `id:          ${project.id}\n` +
    `name:        ${project.name}\n` +
    `forge:       ${projectForgeUrl(project)}\n` +
    (shareUrl ? `share:       ${shareUrl}\n` : "") +
    `description: ${shortenDescription(project.description)}\n` +
    `createdAt:   ${project.createdAt}`
  );
}

export function formatProjectListText(projects: Project[]): string {
  if (projects.length === 0) {
    return "No projects.";
  }
  return projects.map(formatProjectText).join("\n\n");
}

function withProjectForgeUrl(project: Project) {
  const shareUrl = projectShareUrl(project);
  return {
    ...project,
    forgeUrl: projectForgeUrl(project),
    ...(shareUrl ? { shareUrl } : {}),
  };
}

export function formatProjectJson(project: Project): string {
  return `${JSON.stringify(withProjectForgeUrl(project), null, 2)}\n`;
}

export function formatProjectListJson(projects: Project[]): string {
  return `${JSON.stringify(projects.map(withProjectForgeUrl), null, 2)}\n`;
}

export function writeProjectOutput(project: Project, json: boolean): void {
  process.stdout.write(json ? formatProjectJson(project) : `${formatProjectText(project)}\n`);
}

export function writeProjectListOutput(projects: Project[], json: boolean): void {
  process.stdout.write(
    json ? formatProjectListJson(projects) : `${formatProjectListText(projects)}\n`,
  );
}

function formatNullable(value: string | null): string {
  return value ?? "(none)";
}

export function formatResourceText(resource: Resource): string {
  const tags = resource.tags.length > 0 ? resource.tags.join(", ") : "(none)";
  return (
    `id:          ${resource.id}\n` +
    `title:       ${resource.title}\n` +
    `url:         ${resource.url}\n` +
    `forge:       ${resourceForgeUrl(resource)}\n` +
    `category:    ${resource.category}\n` +
    `description: ${resource.description}\n` +
    `tags:        ${tags}\n` +
    `createdAt:   ${resource.createdAt}`
  );
}

export function formatResourceListText(resources: Resource[]): string {
  if (resources.length === 0) {
    return "No resources.";
  }
  return resources.map(formatResourceText).join("\n\n");
}

function withResourceForgeUrl(resource: Resource) {
  return { ...resource, forgeUrl: resourceForgeUrl(resource) };
}

export function formatResourceJson(resource: Resource): string {
  return `${JSON.stringify(withResourceForgeUrl(resource), null, 2)}\n`;
}

export function formatResourceListJson(resources: Resource[]): string {
  return `${JSON.stringify(resources.map(withResourceForgeUrl), null, 2)}\n`;
}

export function writeResourceOutput(resource: Resource, json: boolean): void {
  process.stdout.write(json ? formatResourceJson(resource) : `${formatResourceText(resource)}\n`);
}

export function writeResourceListOutput(resources: Resource[], json: boolean): void {
  process.stdout.write(
    json ? formatResourceListJson(resources) : `${formatResourceListText(resources)}\n`,
  );
}

export function formatNoteText(note: Note): string {
  const tags = note.tags.length > 0 ? note.tags.join(", ") : "(none)";
  const shareUrl = docShareUrl(note);
  const lines = [
    `id:          ${note.id}`,
    `title:       ${note.title}`,
    `forge:       ${docForgeUrl(note)}`,
    `kind:        ${note.kind}`,
    ...(note.status ? [`status:      ${note.status}`] : []),
    `projectId:   ${note.projectId ?? "(none)"}`,
    `tags:        ${tags}`,
    ...(shareUrl
      ? [`share:       ${shareUrl}`, `comments:    ${note.commentsEnabled ? "on" : "off"}`]
      : []),
    `createdAt:   ${note.createdAt}`,
    `updatedAt:   ${note.updatedAt}`,
    `content:\n${note.content}`,
  ];
  return lines.join("\n");
}

export function formatNoteListText(notes: Note[]): string {
  if (notes.length === 0) {
    return "No notes.";
  }
  return notes.map(formatNoteText).join("\n\n");
}

function withNoteForgeUrl(note: Note) {
  const shareUrl = docShareUrl(note);
  return {
    ...note,
    forgeUrl: docForgeUrl(note),
    ...(shareUrl ? { shareUrl } : {}),
  };
}

export function formatNoteJson(note: Note): string {
  return `${JSON.stringify(withNoteForgeUrl(note), null, 2)}\n`;
}

export function formatNoteListJson(notes: Note[]): string {
  return `${JSON.stringify(notes.map(withNoteForgeUrl), null, 2)}\n`;
}

export function writeNoteOutput(note: Note, json: boolean): void {
  process.stdout.write(json ? formatNoteJson(note) : `${formatNoteText(note)}\n`);
}

export function writeNoteListOutput(notes: Note[], json: boolean): void {
  process.stdout.write(json ? formatNoteListJson(notes) : `${formatNoteListText(notes)}\n`);
}

export function formatDocCommentText(comment: DocComment): string {
  const status = comment.resolvedAt ? `resolved (${comment.resolvedAt})` : "open";
  return (
    `id:          ${comment.id}\n` +
    `author:      ${comment.authorName}\n` +
    `status:      ${status}\n` +
    `section:     ${comment.sectionTitle ?? "(whole doc)"}\n` +
    `createdAt:   ${comment.createdAt}\n` +
    `body:\n${comment.body}`
  );
}

export function formatDocCommentListText(comments: DocComment[]): string {
  if (comments.length === 0) {
    return "No comments.";
  }
  return comments.map(formatDocCommentText).join("\n\n");
}

export function writeDocCommentOutput(comment: DocComment, json: boolean): void {
  process.stdout.write(
    json ? `${JSON.stringify(comment, null, 2)}\n` : `${formatDocCommentText(comment)}\n`,
  );
}

export function writeDocCommentListOutput(comments: DocComment[], json: boolean): void {
  process.stdout.write(
    json ? `${JSON.stringify(comments, null, 2)}\n` : `${formatDocCommentListText(comments)}\n`,
  );
}

export function formatMinutesLabel(minutes: number | null): string {
  if (minutes === null) return "(none)";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

export function formatWorkLogText(workLog: WorkLog): string {
  const participants =
    workLog.participants.length > 0 ? workLog.participants.join(", ") : "(none)";
  const lines = [
    `id:           ${workLog.id}`,
    `kind:         ${workLog.kind}`,
    `summary:      ${workLog.summary}`,
    `forge:        ${workLogForgeUrl(workLog)}`,
    `projectId:    ${workLog.projectId ?? "(none)"}`,
    `duration:     ${formatMinutesLabel(workLog.durationMinutes)}`,
    `participants: ${participants}`,
    `occurredAt:   ${workLog.occurredAt}`,
    `createdAt:    ${workLog.createdAt}`,
    `updatedAt:    ${workLog.updatedAt}`,
  ];
  if (workLog.notes) {
    lines.push(`notes:\n${workLog.notes}`);
  }
  return lines.join("\n");
}

export function formatWorkLogListText(workLogs: WorkLog[]): string {
  if (workLogs.length === 0) {
    return "No work logs.";
  }
  return workLogs.map(formatWorkLogText).join("\n\n");
}

function withWorkLogForgeUrl(workLog: WorkLog) {
  return { ...workLog, forgeUrl: workLogForgeUrl(workLog) };
}

export function formatWorkLogJson(workLog: WorkLog): string {
  return `${JSON.stringify(withWorkLogForgeUrl(workLog), null, 2)}\n`;
}

export function formatWorkLogListJson(workLogs: WorkLog[]): string {
  return `${JSON.stringify(workLogs.map(withWorkLogForgeUrl), null, 2)}\n`;
}

export function writeWorkLogOutput(workLog: WorkLog, json: boolean): void {
  process.stdout.write(
    json ? formatWorkLogJson(workLog) : `${formatWorkLogText(workLog)}\n`,
  );
}

export function writeWorkLogListOutput(workLogs: WorkLog[], json: boolean): void {
  process.stdout.write(
    json ? formatWorkLogListJson(workLogs) : `${formatWorkLogListText(workLogs)}\n`,
  );
}

function formatPostSchedule(post: Post): string {
  if (!post.scheduledOn) return "(none)";
  return post.scheduledTime ? `${post.scheduledOn} ${post.scheduledTime}` : post.scheduledOn;
}

function formatPostSummaryText(post: Post): string {
  return [
    `id:        ${post.id}`,
    `title:     ${post.title}`,
    `status:    ${post.status}`,
    `account:   ${post.account}`,
    `date:      ${formatPostSchedule(post)}`,
    `format:    ${formatNullable(post.format)}`,
    `forge:     ${postForgeUrl(post)}`,
  ].join("\n");
}

export function formatPostText(post: Post): string {
  const details: [string, string | number | null][] = [
    ["asset", post.assetPath],
    ["music", post.music],
    ["keyword", post.keyword],
    ["context", post.context],
    ["source", post.sourceUrl],
    ["pillar", post.pillar],
    ["category", post.category],
    ["goal", post.goal],
    ["blog", post.blogStatus],
    ["views", post.views],
    ["likes", post.likes],
    ["comments", post.comments],
    ["shares", post.shares],
  ];
  const texts: [string, string | null][] = [
    ["post title", post.postTitle],
    ["caption", post.caption],
    ["pinned comment", post.pinnedComment],
    ["notes", post.notes],
  ];

  return [
    formatPostSummaryText(post),
    ...details
      .filter(([, value]) => value !== null)
      .map(([label, value]) => `${`${label}:`.padEnd(10)} ${value}`),
    ...texts.filter(([, value]) => value !== null).map(([label, value]) => `${label}:\n${value}`),
  ].join("\n");
}

export function writePostOutput(post: Post, json: boolean): void {
  process.stdout.write(
    json
      ? `${JSON.stringify({ ...post, forgeUrl: postForgeUrl(post) }, null, 2)}\n`
      : `${formatPostText(post)}\n`,
  );
}

/** Lists leave out the caption and notes; `post get` returns them. */
export function writePostListOutput(posts: Post[], json: boolean): void {
  if (json) {
    const summaries = posts.map((post) => ({
      ...toPostSummary(post),
      forgeUrl: postForgeUrl(post),
    }));
    process.stdout.write(`${JSON.stringify(summaries, null, 2)}\n`);
    return;
  }
  process.stdout.write(
    posts.length === 0 ? "No posts.\n" : `${posts.map(formatPostSummaryText).join("\n\n")}\n`,
  );
}
