import {
  localDate,
  mondayOf,
  parseJournalEntryCreateInput,
  parseJournalEntryUpdateInput,
  parseWeekLogInput,
} from "@forge/core";
import { getFlagValue, getPositionals, hasFlag } from "../flags.js";
import {
  writeDeletedOutput,
  writeErrorOutput,
  writeJournalEntryOutput,
  writeWeekLogOutput,
} from "../format.js";
import { createAuthedJournalService, journalTimeZone } from "../supabase.js";

const JOURNAL_HELP = `Usage:
  forge-cli journal <command> [options]

Commands:
  week      Show a Monday-to-Sunday week: entries, meetings and ticket activity
  add       Add a journal entry
  update    Update an entry by id
  delete    Delete an entry by id

Shared options:
  --json                   Emit JSON instead of text (week|add|update)

week options:
  --week <YYYY-MM-DD>      Any date in the week; defaults to the current week
  --project-id <id>        Only entries, meetings and tickets of this project
  --time-zone <iana>       Defaults to FORGE_TIME_ZONE (America/Lima if unset)

add options:
  --kind <meeting|task|other>   Required
  --body <text>                 Required (max 2000)
  --date <YYYY-MM-DD>           Optional; defaults to today
  --project-id <id>             Optional; omit for a global entry

update options (at least one):
  --kind <meeting|task|other>
  --body <text>
  --date <YYYY-MM-DD>
  --project-id <id>             Link to a project
  --clear-project               Unlink from its project

Examples:
  forge-cli journal week --json
  forge-cli journal week --week 2026-11-09 --project-id <id>
  forge-cli journal add --kind meeting --body "Sync with the client" --date 2026-11-10
  forge-cli journal update <id> --body "Sync with the client and design"
  forge-cli journal delete <id>
`;

function fail(message: string, json: boolean): void {
  writeErrorOutput(message, json);
  process.exitCode = 1;
}

function readEntryFlags(args: string[]): Record<string, unknown> {
  const raw: Record<string, unknown> = {};
  const kind = getFlagValue(args, "--kind");
  const body = getFlagValue(args, "--body");
  const date = getFlagValue(args, "--date");
  const projectId = getFlagValue(args, "--project-id");

  if (kind !== undefined) raw.kind = kind;
  if (body !== undefined) raw.body = body;
  if (date !== undefined) raw.entryDate = date;
  if (projectId !== undefined) raw.projectId = projectId;

  return raw;
}

async function runWeek(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const timeZone = getFlagValue(args, "--time-zone") ?? journalTimeZone();
  const anyDayOfWeek = getFlagValue(args, "--week") ?? localDate(new Date(), timeZone);
  const projectId = getFlagValue(args, "--project-id");

  const input = parseWeekLogInput({
    weekStart: /^\d{4}-\d{2}-\d{2}$/.test(anyDayOfWeek) ? mondayOf(anyDayOfWeek) : anyDayOfWeek,
    timeZone,
    ...(projectId !== undefined ? { projectId } : {}),
  });
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedJournalService();
  writeWeekLogOutput(await service.weekLog(input), json);
}

async function runAdd(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const input = parseJournalEntryCreateInput(readEntryFlags(args));
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedJournalService();
  writeJournalEntryOutput(await service.create(input), json);
}

async function runUpdate(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing entry id.\n\nUsage: forge-cli journal update <id> [--body …]", json);
    return;
  }

  const raw = readEntryFlags(args);
  if (hasFlag(args, "--clear-project")) {
    if (raw.projectId !== undefined) {
      fail("Use either --project-id or --clear-project, not both.", json);
      return;
    }
    raw.projectId = null;
  }

  const input = parseJournalEntryUpdateInput(raw);
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedJournalService();
  writeJournalEntryOutput(await service.update(id, input), json);
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing entry id.\n\nUsage: forge-cli journal delete <id>", json);
    return;
  }

  const service = await createAuthedJournalService();
  await service.delete(id);
  writeDeletedOutput("journal entry", id, json);
}

export async function runJournal(args: string[]): Promise<void> {
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(`${JOURNAL_HELP}\n`);
    return;
  }

  const [subcommand, ...rest] = args;

  switch (subcommand) {
    case "week":
      await runWeek(rest);
      return;
    case "add":
      await runAdd(rest);
      return;
    case "update":
      await runUpdate(rest);
      return;
    case "delete":
      await runDelete(rest);
      return;
    default:
      fail(`Unknown journal command: ${subcommand}\n\n${JOURNAL_HELP}`, hasFlag(args, "--json"));
  }
}
