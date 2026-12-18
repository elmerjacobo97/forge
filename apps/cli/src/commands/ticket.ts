import { createAuthedClient, createAuthedDevBoardService } from "../supabase.js";
import { getFlagPair, getFlagValue, getFlagValues, getPositionals, hasFlag } from "../flags.js";
import {
  writeCommentListOutput,
  writeCommentOutput,
  writeDeletedOutput,
  writeErrorOutput,
  writeNextContextOutput,
  writeTimeEntriesOutput,
  writeTicketListOutput,
  writeTicketOutput,
} from "../format.js";
import { writeReportOutput } from "../report-format.js";
import {
  COLUMNS,
  COMPLEXITY_LEVELS,
  PRIORITIES,
  buildActivityReport,
  createActivityService,
  createDevBoardService,
  createProjectsService,
  enrichWorkLogs,
  groupActivity,
  parseColumnId,
  parseTicketCommentInput,
  parseTicketCreateInput,
  parseTicketMoveInput,
  parseTicketReportInput,
  parseTicketTimeAdjustInput,
  parseTicketUpdateInput,
  resolveReportWindow,
  type ActivityReport,
  type ColumnId,
  type Ticket,
} from "@forge/core";

const TICKET_HELP = `Usage:
  forge-cli ticket <command> [options]

Commands:
  create    Create a ticket
  list      List tickets in a project
  get       Get a ticket by id
  update    Update title/description/priority/handoff
  delete    Delete a ticket by id
  move      Move a ticket to another column
  time-entries  List a ticket's time entries
  adjust-time  Adjust the logged time of a ticket
  next      Show the next pending ticket with context
  comment   Add a comment to a ticket
  comments  List a ticket comments
  report    Summarize ticket activity in a rolling window

Shared options:
  --json                       Emit JSON instead of text (all commands)

create options:
  --project-id <id>            Required Dev Board project id
  --title <text>               Required (1-120)
  --description <text>         Optional (default "")
  --priority <priority>        Optional (${PRIORITIES.join(" | ")}, default med)
  --responsible <name>         Optional responsible name (max 120 characters)
  --column <column>            Optional (${COLUMNS.join(" | ")}, default backlog)
  --complexity <level>         Optional (${COMPLEXITY_LEVELS.join(" | ")})
  --start-date <iso>           Optional ISO 8601 timestamp with offset
  --due-date <iso>             Optional ISO 8601 timestamp with offset

list options:
  --project-id <id>            Required Dev Board project id
  --column <column>            Optional filter by column

next options:
  --project-id <id>            Optional project filter (default: all projects)

report options:
  --days <n>                   Rolling window in days (1-90, default 7)
  --since <iso>                Window start (overrides --days)
  --until <iso>                Window end (default: now)
  --column <column>            Filter by current column (repeatable)
  --project-id <id>            Optional project filter

update options (at least one):
  --title <text>
  --description <text>
  --priority <priority>
  --branch <name>              Bind a git branch (1-200)
  --pr-url <url>               Bind a PR URL (http/https, max 2048)
  --clear-branch               Clear the branch
  --clear-pr-url               Clear the PR URL
  --responsible <name>         Set the responsible name (max 120 characters)
  --clear-responsible          Clear the responsible name
  --complexity <level>         Set complexity (${COMPLEXITY_LEVELS.join(" | ")})
  --clear-complexity           Clear complexity
  --start-date <iso>           Set Start Date (ISO 8601 timestamp with offset)
  --clear-start-date           Clear Start Date
  --due-date <iso>             Set Due Date (ISO 8601 timestamp with offset)
  --clear-due-date             Clear Due Date

move options:
  --column <column>            Required destination column
  --branch <name>              Bind a git branch in the same call
  --pr-url <url>               Bind a PR URL in the same call
  --clear-branch               Clear the branch
  --clear-pr-url               Clear the PR URL

time-entries options:
  <id>                         Required ticket id

adjust-time options (exactly one):
  --set <duration>             Rewrite the last closed session (30m | 1h30m | 90m)
  --set-total <duration>       Set the logged total; only when the ticket has no time entries
  --remove-last                Delete the last closed session
  --stop-at <now|iso>          Stop the running session at that time (now = pause)
  --stop-with <duration>       Stop the running session now, logging that duration (may exceed
                               the elapsed time; the session start moves back)
  --add <duration>             Log a manual session (duration must be greater than zero)
  --date <YYYY-MM-DD>          Optional end date for --add (cannot be in the future)
  --update-entry <entryId> <duration>
                               Edit a session by id (0m removes that session)
  --delete-entry <entryId>     Delete a session by id

comment options:
  --body <text>                Required (1-5000)
  --author <author>            Optional (user | agent, default user)

Examples:
  forge-cli ticket create --project-id <id> --title "Ship CLI"
  forge-cli ticket create --project-id <id> --title "WIP" --column in_progress --priority high
  forge-cli ticket create --project-id <id> --title "Plan release" --complexity high --start-date 2026-09-28T21:29:00-06:00 --due-date 2026-10-02T17:00:00-06:00
  forge-cli ticket list --project-id <id>
  forge-cli ticket list --project-id <id> --column todo --json
  forge-cli ticket get <id>
  forge-cli ticket update <id> --title "New title"
  forge-cli ticket update <id> --complexity medium --start-date 2026-09-28T21:29:00-06:00
  forge-cli ticket update <id> --clear-complexity --clear-start-date --clear-due-date
  forge-cli ticket update <id> --clear-branch --clear-pr-url
  forge-cli ticket move <id> --column validation
  forge-cli ticket move <id> --column review --branch dev/handoff --pr-url https://github.com/acme/forge/pull/17
  forge-cli ticket adjust-time <id> --set 1h30m
  forge-cli ticket adjust-time <id> --set-total 20m
  forge-cli ticket adjust-time <id> --remove-last
  forge-cli ticket adjust-time <id> --stop-at now
  forge-cli ticket adjust-time <id> --stop-with 3h
  forge-cli ticket time-entries <id>
  forge-cli ticket time-entries <id> --json
  forge-cli ticket adjust-time <id> --add 45m --date 2026-09-28
  forge-cli ticket adjust-time <id> --update-entry <entry-id> 1h30m
  forge-cli ticket adjust-time <id> --delete-entry <entry-id>
  forge-cli ticket next --json
  forge-cli ticket comment <id> --body "Moved to review" --author agent
  forge-cli ticket comments <id> --json
  forge-cli ticket report
  forge-cli ticket report --days 7 --json
  forge-cli ticket report --since 2026-09-04T15:00:00Z --project-id <id>
  forge-cli ticket delete <id> --json
`;

function fail(message: string, json: boolean): void {
  writeErrorOutput(message, json);
  process.exitCode = 1;
}

async function runCreate(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const input = parseTicketCreateInput({
    projectId: getFlagValue(args, "--project-id"),
    title: getFlagValue(args, "--title"),
    description: getFlagValue(args, "--description") ?? "",
    priority: getFlagValue(args, "--priority") ?? "med",
    column: getFlagValue(args, "--column") ?? "backlog",
    responsibleName: getFlagValue(args, "--responsible"),
    complexity: getFlagValue(args, "--complexity"),
    startDate: getFlagValue(args, "--start-date"),
    dueDate: getFlagValue(args, "--due-date"),
  });

  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const { client } = await createAuthedClient();
  const projects = createProjectsService({ client });
  // Verify the project exists and belongs to the authenticated user.
  await projects.get(input.projectId);

  const service = createDevBoardService({ client });
  const ticket = await service.create(input);
  writeTicketOutput(ticket, json);
}

async function runList(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const projectId = getFlagValue(args, "--project-id")?.trim();
  if (!projectId) {
    fail(
      "Project id is required (--project-id).\n\nUsage: forge-cli ticket list --project-id <id>",
      json,
    );
    return;
  }

  const columnRaw = getFlagValue(args, "--column");
  let columnFilter: ColumnId | undefined;

  if (columnRaw !== undefined) {
    const parsed = parseColumnId(columnRaw);
    if (typeof parsed === "object" && "error" in parsed) {
      fail(parsed.error, json);
      return;
    }
    columnFilter = parsed;
  }

  const service = await createAuthedDevBoardService();
  const tickets = await service.list(projectId, columnFilter);
  writeTicketListOutput(tickets, json);
}

async function runGet(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing ticket id.\n\nUsage: forge-cli ticket get <id>", json);
    return;
  }

  const service = await createAuthedDevBoardService();
  const ticket = await service.get(id);
  writeTicketOutput(ticket, json);
}

async function runUpdate(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing ticket id.\n\nUsage: forge-cli ticket update <id> [--title …]", json);
    return;
  }

  const raw: Record<string, unknown> = {};
  const title = getFlagValue(args, "--title");
  const description = getFlagValue(args, "--description");
  const priority = getFlagValue(args, "--priority");
  const branch = getFlagValue(args, "--branch");
  const prUrl = getFlagValue(args, "--pr-url");
  const responsibleName = getFlagValue(args, "--responsible");
  const complexity = getFlagValue(args, "--complexity");
  const startDate = getFlagValue(args, "--start-date");
  const dueDate = getFlagValue(args, "--due-date");

  if (title !== undefined) raw.title = title;
  if (description !== undefined) raw.description = description;
  if (priority !== undefined) raw.priority = priority;
  if (branch !== undefined) raw.branch = branch;
  if (prUrl !== undefined) raw.prUrl = prUrl;
  if (responsibleName !== undefined) raw.responsibleName = responsibleName;
  if (complexity !== undefined) raw.complexity = complexity;
  if (startDate !== undefined) raw.startDate = startDate;
  if (dueDate !== undefined) raw.dueDate = dueDate;
  if (hasFlag(args, "--clear-branch")) raw.clearBranch = true;
  if (hasFlag(args, "--clear-pr-url")) raw.clearPrUrl = true;
  if (hasFlag(args, "--clear-responsible")) raw.clearResponsible = true;
  if (hasFlag(args, "--clear-start-date")) raw.clearStartDate = true;
  if (hasFlag(args, "--clear-due-date")) raw.clearDueDate = true;
  if (hasFlag(args, "--clear-complexity")) raw.clearComplexity = true;

  const input = parseTicketUpdateInput(raw);
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedDevBoardService();
  const ticket = await service.update(id, input);
  writeTicketOutput(ticket, json);
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing ticket id.\n\nUsage: forge-cli ticket delete <id>", json);
    return;
  }

  const service = await createAuthedDevBoardService();
  await service.delete(id);
  writeDeletedOutput("ticket", id, json);
}

async function runMove(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  const column = getFlagValue(args, "--column");

  const input = parseTicketMoveInput({
    id: id ?? "",
    column,
    branch: getFlagValue(args, "--branch"),
    prUrl: getFlagValue(args, "--pr-url"),
    clearBranch: hasFlag(args, "--clear-branch"),
    clearPrUrl: hasFlag(args, "--clear-pr-url"),
  });
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedDevBoardService();
  const ticket = await service.move(input);
  writeTicketOutput(ticket, json);
}

async function runAdjustTime(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  for (const flag of ["--add", "--date", "--delete-entry"]) {
    if (hasFlag(args, flag) && getFlagValue(args, flag) === undefined) {
      fail(`${flag} requires a value.`, json);
      return;
    }
  }
  const updateEntry = getFlagPair(args, "--update-entry");
  if (hasFlag(args, "--update-entry") && updateEntry === undefined) {
    fail("--update-entry requires an entry id and duration.", json);
    return;
  }

  const input = parseTicketTimeAdjustInput({
    id: id ?? "",
    set: getFlagValue(args, "--set"),
    setTotal: getFlagValue(args, "--set-total"),
    removeLast: hasFlag(args, "--remove-last") || undefined,
    stopAt: getFlagValue(args, "--stop-at"),
    stopWith: getFlagValue(args, "--stop-with"),
    add: getFlagValue(args, "--add"),
    date: getFlagValue(args, "--date"),
    updateEntry: updateEntry ? { entryId: updateEntry[0], duration: updateEntry[1] } : undefined,
    deleteEntry: getFlagValue(args, "--delete-entry"),
  });
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedDevBoardService();
  const ticket = await service.adjustTime(input);
  writeTicketOutput(ticket, json);
}

async function runTimeEntries(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing ticket id.\n\nUsage: forge-cli ticket time-entries <id> [--json]", json);
    return;
  }

  const service = await createAuthedDevBoardService();
  const entries = await service.listTimeEntries(id);
  writeTimeEntriesOutput(entries, json);
}

async function runNext(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const projectId = getFlagValue(args, "--project-id")?.trim();

  const service = await createAuthedDevBoardService();
  const context = await service.next(projectId ? { projectId } : {});
  writeNextContextOutput(context, json);
}

async function runComment(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing ticket id.\n\nUsage: forge-cli ticket comment <id> --body <text>", json);
    return;
  }

  const input = parseTicketCommentInput({
    body: getFlagValue(args, "--body"),
    author: getFlagValue(args, "--author"),
  });
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedDevBoardService();
  const comment = await service.addComment(id, input.body, input.author);
  writeCommentOutput(comment, json);
}

async function runComments(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing ticket id.\n\nUsage: forge-cli ticket comments <id>", json);
    return;
  }

  const service = await createAuthedDevBoardService();
  const comments = await service.listComments(id);
  writeCommentListOutput(comments, json);
}

async function runReport(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const columns = getFlagValues(args, "--column");
  const input = parseTicketReportInput({
    days: getFlagValue(args, "--days") ?? "7",
    since: getFlagValue(args, "--since"),
    until: getFlagValue(args, "--until"),
    projectId: getFlagValue(args, "--project-id"),
    columns: columns.length > 0 ? columns : undefined,
  });
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const window = resolveReportWindow({
    days: input.days,
    since: input.since,
    until: input.until,
  });

  const { client } = await createAuthedClient();
  const projectsService = createProjectsService({ client });
  const projects = input.projectId
    ? [await projectsService.get(input.projectId)]
    : await projectsService.list();

  const board = createDevBoardService({ client });
  const tickets: Ticket[] = [];
  for (const project of projects) {
    tickets.push(...(await board.list(project.id)));
  }

  const activity = createActivityService({ client });
  const [events, comments, rawWorkLogs] = await Promise.all([
    activity.listEvents(window.from, window.to),
    activity.listCommentsInRange(window.from, window.to),
    activity.listWorkLogsInRange(window.from, window.to, input.projectId),
  ]);

  const report: ActivityReport = buildActivityReport({
    window,
    tickets: groupActivity({ tickets, projects, events, comments, columns: input.columns }),
    workLogs: enrichWorkLogs({
      workLogs: rawWorkLogs,
      projects,
      projectId: input.projectId,
    }),
  });
  writeReportOutput(report, json);
}

export async function runTicket(args: string[]): Promise<void> {
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(`${TICKET_HELP}\n`);
    return;
  }

  const [subcommand, ...rest] = args;

  switch (subcommand) {
    case "create":
      await runCreate(rest);
      return;
    case "list":
      await runList(rest);
      return;
    case "get":
      await runGet(rest);
      return;
    case "update":
      await runUpdate(rest);
      return;
    case "delete":
      await runDelete(rest);
      return;
    case "move":
      await runMove(rest);
      return;
    case "time-entries":
      await runTimeEntries(rest);
      return;
    case "adjust-time":
      await runAdjustTime(rest);
      return;
    case "next":
      await runNext(rest);
      return;
    case "comment":
      await runComment(rest);
      return;
    case "comments":
      await runComments(rest);
      return;
    case "report":
      await runReport(rest);
      return;
    default:
      fail(`Unknown ticket command: ${subcommand}\n\n${TICKET_HELP}`, hasFlag(args, "--json"));
  }
}
