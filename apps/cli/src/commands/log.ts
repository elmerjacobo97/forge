import {
  parseWorkLogCreateInput,
  parseWorkLogUpdateInput,
  WORK_LOG_KINDS,
} from "@forge/core";
import type { WorkLogKind, WorkLogListOptions } from "@forge/core";
import {
  getFlagValue,
  getPositionals,
  hasFlag,
  parseDurationMinutes,
  parseListOptions,
  parseTagsFlag,
} from "../flags.js";
import {
  writeDeletedOutput,
  writeErrorOutput,
  writeWorkLogListOutput,
  writeWorkLogOutput,
} from "../format.js";
import { createAuthedWorkLogsService } from "../supabase.js";

const LOG_HELP = `Usage:
  forge-cli log <command> [options]

Commands:
  add       Add a work log entry
  list      List work log entries
  get       Get a work log entry by id
  update    Update a work log entry by id
  delete    Delete a work log entry by id

Shared options:
  --json                               Emit JSON instead of text

list options:
  --from <iso>                         Only entries on or after this ISO timestamp
  --to <iso>                           Only entries on or before this ISO timestamp
  --kind <kind>                        Filter by kind (${WORK_LOG_KINDS.join("|")})
  --project <id>                       Filter by project id (alias: --project-id)
  --participant <name>                 Filter by participant
  --q <text>                           Search summary and notes
  --limit <n>                          Optional max rows (1-1000)
  --offset <n>                         Optional rows to skip (>= 0, requires --limit)

add options:
  --summary <text>                     Required (or pass as first positional, 2-240 chars)
  --kind <kind>                        Optional (${WORK_LOG_KINDS.join("|")}, default: other)
  --project <id>                       Optional project UUID (alias: --project-id)
  --duration <val>                     Optional duration (15m, 1h, 1h30m, or integer minutes)
  --participants <a,b,c>               Optional comma-separated participants
  --notes <markdown>                   Optional markdown notes
  --at <iso>                           Optional ISO timestamp (cannot be in the future)

update options (at least one):
  --summary <text>
  --kind <kind>
  --project <id> / --clear-project
  --duration <val> / --clear-duration
  --participants <a,b,c>               Replaces participants
  --add-participants <a,b>             Adds participants (cannot combine with --participants)
  --remove-participants <a,b>          Removes participants (cannot combine with --participants)
  --notes <markdown> / --clear-notes
  --at <iso>

Examples:
  forge-cli log add "Weekly sync" --kind meeting --duration 30m --participants alice,bob
  forge-cli log list --from 2026-12-14T00:00:00Z --kind meeting --json
  forge-cli log update <id> --add-participants carlos --duration 45m
  forge-cli log delete <id>
`;

function fail(message: string, json: boolean): void {
  writeErrorOutput(message, json);
  process.exitCode = 1;
}

function readProjectFlag(args: string[]): string | undefined {
  return getFlagValue(args, "--project") ?? getFlagValue(args, "--project-id");
}

function readWorkLogFlags(
  args: string[],
): { raw: Record<string, unknown> } | { error: string } {
  const raw: Record<string, unknown> = {};
  const summary = getFlagValue(args, "--summary");
  const kind = getFlagValue(args, "--kind");
  const projectId = readProjectFlag(args);
  const notes = getFlagValue(args, "--notes");
  const occurredAt = getFlagValue(args, "--at");

  if (summary !== undefined) raw.summary = summary;
  if (kind !== undefined) raw.kind = kind;
  if (projectId !== undefined) raw.projectId = projectId;
  if (notes !== undefined) raw.notes = notes;
  if (occurredAt !== undefined) raw.occurredAt = occurredAt;

  if (hasFlag(args, "--duration")) {
    const durationRaw = getFlagValue(args, "--duration");
    if (durationRaw === undefined) {
      return { error: "--duration requires a value (e.g. 15m, 1h, 1h30m, or 45)." };
    }
    const parsedDuration = parseDurationMinutes(durationRaw);
    if (typeof parsedDuration !== "number") {
      return parsedDuration;
    }
    raw.durationMinutes = parsedDuration;
  }

  if (hasFlag(args, "--participants")) {
    raw.participants = parseTagsFlag(getFlagValue(args, "--participants"));
  }
  if (hasFlag(args, "--add-participants")) {
    raw.addParticipants = parseTagsFlag(getFlagValue(args, "--add-participants"));
  }
  if (hasFlag(args, "--remove-participants")) {
    raw.removeParticipants = parseTagsFlag(getFlagValue(args, "--remove-participants"));
  }

  return { raw };
}

async function runAdd(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const parsedFlags = readWorkLogFlags(args);
  if ("error" in parsedFlags) {
    fail(parsedFlags.error, json);
    return;
  }
  const { raw } = parsedFlags;

  if (raw.summary === undefined) {
    const [positionalSummary] = getPositionals(args);
    if (positionalSummary) raw.summary = positionalSummary;
  }

  const input = parseWorkLogCreateInput(raw);
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedWorkLogsService();
  writeWorkLogOutput(await service.create(input), json);
}

async function runList(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const parsed = parseListOptions(args);
  if ("error" in parsed) {
    fail(parsed.error, json);
    return;
  }

  const options: WorkLogListOptions = { ...parsed.options };
  const from = getFlagValue(args, "--from");
  const to = getFlagValue(args, "--to");
  const kind = getFlagValue(args, "--kind");
  const projectId = readProjectFlag(args);
  const participant = getFlagValue(args, "--participant");
  const q = getFlagValue(args, "--q");

  if (kind !== undefined) {
    if (!(WORK_LOG_KINDS as readonly string[]).includes(kind)) {
      fail(`Kind must be one of ${WORK_LOG_KINDS.join(", ")}.`, json);
      return;
    }
    options.kind = kind as WorkLogKind;
  }
  if (from !== undefined) options.from = from;
  if (to !== undefined) options.to = to;
  if (projectId !== undefined) options.projectId = projectId;
  if (participant !== undefined) options.participant = participant;
  if (q !== undefined) options.q = q;

  const service = await createAuthedWorkLogsService();
  writeWorkLogListOutput(await service.list(options), json);
}

async function runGet(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing work log id.\n\nUsage: forge-cli log get <id>", json);
    return;
  }

  const service = await createAuthedWorkLogsService();
  writeWorkLogOutput(await service.get(id), json);
}

async function runUpdate(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing work log id.\n\nUsage: forge-cli log update <id> [--summary …]", json);
    return;
  }

  const parsedFlags = readWorkLogFlags(args);
  if ("error" in parsedFlags) {
    fail(parsedFlags.error, json);
    return;
  }
  const { raw } = parsedFlags;

  if (hasFlag(args, "--clear-project")) {
    if (raw.projectId !== undefined) {
      fail("Use either --project or --clear-project, not both.", json);
      return;
    }
    raw.projectId = null;
  }
  if (hasFlag(args, "--clear-duration")) {
    if (raw.durationMinutes !== undefined) {
      fail("Use either --duration or --clear-duration, not both.", json);
      return;
    }
    raw.durationMinutes = null;
  }
  if (hasFlag(args, "--clear-notes")) {
    if (raw.notes !== undefined) {
      fail("Use either --notes or --clear-notes, not both.", json);
      return;
    }
    raw.notes = null;
  }

  const input = parseWorkLogUpdateInput(raw);
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedWorkLogsService();
  writeWorkLogOutput(await service.update(id, input), json);
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing work log id.\n\nUsage: forge-cli log delete <id>", json);
    return;
  }

  const service = await createAuthedWorkLogsService();
  await service.delete(id);
  writeDeletedOutput("work log", id, json);
}

export async function runLog(args: string[]): Promise<void> {
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(`${LOG_HELP}\n`);
    return;
  }

  const [subcommand, ...rest] = args;

  switch (subcommand) {
    case "add":
      await runAdd(rest);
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
    default:
      fail(`Unknown log command: ${subcommand}\n\n${LOG_HELP}`, hasFlag(args, "--json"));
  }
}
