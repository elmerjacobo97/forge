import { resourceForgeUrl } from "@forge/core";
import type {
  Idea,
  JournalEntry,
  NextTicketContext,
  Note,
  Project,
  ProjectFlow,
  ProjectMap,
  ProjectModule,
  Resource,
  Ticket,
  TicketComment,
  WeekLog,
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

export function formatTicketJson(ticket: Ticket): string {
  return `${JSON.stringify(ticket, null, 2)}\n`;
}

export function formatTicketListJson(tickets: Ticket[]): string {
  return `${JSON.stringify(tickets, null, 2)}\n`;
}

export function writeTicketOutput(ticket: Ticket, json: boolean): void {
  process.stdout.write(json ? formatTicketJson(ticket) : `${formatTicketText(ticket)}\n`);
}

export function writeTicketListOutput(tickets: Ticket[], json: boolean): void {
  process.stdout.write(json ? formatTicketListJson(tickets) : `${formatTicketListText(tickets)}\n`);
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
  return (
    `id:          ${project.id}\n` +
    `name:        ${project.name}\n` +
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

export function formatProjectJson(project: Project): string {
  return `${JSON.stringify(project, null, 2)}\n`;
}

export function formatProjectListJson(projects: Project[]): string {
  return `${JSON.stringify(projects, null, 2)}\n`;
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

export function formatIdeaText(idea: Idea): string {
  const tags = idea.tags.length > 0 ? idea.tags.join(", ") : "(none)";
  const links = idea.links.length > 0 ? idea.links.join(", ") : "(none)";
  return (
    `id:          ${idea.id}\n` +
    `title:       ${idea.title}\n` +
    `status:      ${idea.status}\n` +
    `category:    ${idea.category}\n` +
    `content:     ${idea.content}\n` +
    `tags:        ${tags}\n` +
    `links:       ${links}\n` +
    `createdAt:   ${idea.createdAt}`
  );
}

export function formatIdeaListText(ideas: Idea[]): string {
  if (ideas.length === 0) {
    return "No ideas.";
  }
  return ideas.map(formatIdeaText).join("\n\n");
}

export function formatIdeaJson(idea: Idea): string {
  return `${JSON.stringify(idea, null, 2)}\n`;
}

export function formatIdeaListJson(ideas: Idea[]): string {
  return `${JSON.stringify(ideas, null, 2)}\n`;
}

export function writeIdeaOutput(idea: Idea, json: boolean): void {
  process.stdout.write(json ? formatIdeaJson(idea) : `${formatIdeaText(idea)}\n`);
}

export function writeIdeaListOutput(ideas: Idea[], json: boolean): void {
  process.stdout.write(json ? formatIdeaListJson(ideas) : `${formatIdeaListText(ideas)}\n`);
}

export function formatNoteText(note: Note): string {
  const tags = note.tags.length > 0 ? note.tags.join(", ") : "(none)";
  return (
    `id:          ${note.id}\n` +
    `title:       ${note.title}\n` +
    `projectId:   ${note.projectId ?? "(none)"}\n` +
    `tags:        ${tags}\n` +
    `createdAt:   ${note.createdAt}\n` +
    `updatedAt:   ${note.updatedAt}\n` +
    `content:\n${note.content}`
  );
}

export function formatNoteListText(notes: Note[]): string {
  if (notes.length === 0) {
    return "No notes.";
  }
  return notes.map(formatNoteText).join("\n\n");
}

export function formatNoteJson(note: Note): string {
  return `${JSON.stringify(note, null, 2)}\n`;
}

export function formatNoteListJson(notes: Note[]): string {
  return `${JSON.stringify(notes, null, 2)}\n`;
}

export function writeNoteOutput(note: Note, json: boolean): void {
  process.stdout.write(json ? formatNoteJson(note) : `${formatNoteText(note)}\n`);
}

export function writeNoteListOutput(notes: Note[], json: boolean): void {
  process.stdout.write(json ? formatNoteListJson(notes) : `${formatNoteListText(notes)}\n`);
}

export function formatJournalEntryText(entry: JournalEntry): string {
  return (
    `id:          ${entry.id}\n` +
    `date:        ${entry.entryDate}\n` +
    `kind:        ${entry.kind}\n` +
    `projectId:   ${entry.projectId ?? "(none)"}\n` +
    `body:        ${entry.body}`
  );
}

export function formatJournalEntryJson(entry: JournalEntry): string {
  return `${JSON.stringify(entry, null, 2)}\n`;
}

export function writeJournalEntryOutput(entry: JournalEntry, json: boolean): void {
  process.stdout.write(json ? formatJournalEntryJson(entry) : `${formatJournalEntryText(entry)}\n`);
}

function weekdayLabel(date: string): string {
  const weekday = new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
  return `${weekday} ${date}`;
}

function pluralize(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

export function formatWeekLogText(log: WeekLog): string {
  const days = log.days.map((day) => {
    const lines = [
      ...day.entries.map((entry) => `  [${entry.kind}] ${entry.body}  (id: ${entry.id})`),
      ...day.meetings.map(
        (meeting) =>
          `  meeting: ${meeting.title}` + (meeting.project ? ` (${meeting.project.name})` : ""),
      ),
      ...day.tickets.map(({ ticket, project, events, comments }) => {
        const activity = [
          ...(events.length > 0 ? [pluralize(events.length, "move")] : []),
          ...(comments.length > 0 ? [pluralize(comments.length, "comment")] : []),
        ].join(", ");
        return (
          `  ticket: ${ticket.title} [${ticket.column}]` +
          (project ? ` (${project.name})` : "") +
          (activity ? ` — ${activity}` : "")
        );
      }),
    ];
    return [weekdayLabel(day.date), ...(lines.length > 0 ? lines : ["  (nothing)"])].join("\n");
  });
  return [`Week ${log.weekStart} to ${log.weekEnd}`, ...days].join("\n\n");
}

export function formatWeekLogJson(log: WeekLog): string {
  return `${JSON.stringify(log, null, 2)}\n`;
}

export function writeWeekLogOutput(log: WeekLog, json: boolean): void {
  process.stdout.write(json ? formatWeekLogJson(log) : `${formatWeekLogText(log)}\n`);
}

export function formatProjectMapText(map: ProjectMap): string {
  if (map.modules.length === 0) return "No modules.";
  return map.modules
    .map((module) => {
      const flows = map.flows.filter((flow) => flow.moduleSlug === module.slug);
      const header =
        `${module.slug}  ${module.name}` +
        (module.dependsOn.length > 0 ? `  -> ${module.dependsOn.join(", ")}` : "");
      const lines = flows.map((flow) => `  ${flow.slug}  ${flow.title} (${flow.stepCount} steps)`);
      return [header, ...lines].join("\n");
    })
    .join("\n\n");
}

export function formatProjectMapJson(map: ProjectMap): string {
  return `${JSON.stringify(map, null, 2)}\n`;
}

export function formatProjectModuleText(module: ProjectModule): string {
  return (
    `slug:        ${module.slug}\n` +
    `name:        ${module.name}\n` +
    `description: ${shortenDescription(module.description)}\n` +
    `dependsOn:   ${module.dependsOn.join(", ") || "(none)"}\n` +
    `updatedAt:   ${module.updatedAt}`
  );
}

export function formatProjectModuleJson(module: ProjectModule): string {
  return `${JSON.stringify(module, null, 2)}\n`;
}

export function formatProjectFlowText(flow: ProjectFlow): string {
  const steps = flow.steps.map((step, index) => {
    const where = step.file ? ` ${step.file}${step.line ? `:${step.line}` : ""}` : "";
    const mark = step.inferred ? " [inferred]" : "";
    const io = [step.input && `in: ${step.input}`, step.output && `out: ${step.output}`]
      .filter(Boolean)
      .join("; ");
    return `${index + 1}. [${step.kind}] ${step.label}${where}${mark}${io ? ` (${io})` : ""}`;
  });
  return (
    `slug:      ${flow.slug}\n` +
    `module:    ${flow.moduleSlug}\n` +
    `title:     ${flow.title}\n` +
    `summary:   ${shortenDescription(flow.summary)}\n` +
    `commit:    ${formatNullable(flow.commit)}\n` +
    `updatedAt: ${flow.updatedAt}\n` +
    `steps:\n${steps.join("\n")}`
  );
}

export function formatProjectFlowJson(flow: ProjectFlow): string {
  return `${JSON.stringify(flow, null, 2)}\n`;
}

export function writeProjectMapOutput(map: ProjectMap, json: boolean): void {
  process.stdout.write(json ? formatProjectMapJson(map) : `${formatProjectMapText(map)}\n`);
}

export function writeProjectModuleOutput(module: ProjectModule, json: boolean): void {
  process.stdout.write(
    json ? formatProjectModuleJson(module) : `${formatProjectModuleText(module)}\n`,
  );
}

export function writeProjectFlowOutput(flow: ProjectFlow, json: boolean): void {
  process.stdout.write(json ? formatProjectFlowJson(flow) : `${formatProjectFlowText(flow)}\n`);
}
