import {
  docKindSchema,
  docStatusSchema,
  parseNoteCreateInput,
  parseNoteUpdateInput,
} from "@forge/core";
import type { NoteListOptions } from "@forge/core";
import {
  getFlagValue,
  getPositionals,
  hasFlag,
  parseListOptions,
  parseShareFlags,
  parseTagsFlag,
} from "../flags.js";
import {
  writeDeletedOutput,
  writeDocCommentListOutput,
  writeDocCommentOutput,
  writeErrorOutput,
  writeNoteListOutput,
  writeNoteOutput,
} from "../format.js";
import { createAuthedNotesService } from "../supabase.js";

const DOC_HELP = `Usage:
  forge-cli doc <command> [options]
  forge-cli note <command> [options]    (alias for doc)

Commands:
  add       Add a doc (note|spec|meeting|decision)
  list      List or search your docs
  get       Get a doc by id
  update    Update a doc by id
  delete    Delete a doc by id
  share     Enable, disable, or regenerate a public share link
  comments  List, resolve, reopen, or delete review comments

Shared options:
  --json                       Emit JSON instead of text

list options:
  --q <text>                   Search title, content and exact tag
  --tag <tag>                  Only docs with this tag
  --project-id <id>            Only docs linked to this project
  --kind <kind>                Filter by kind (note|spec|meeting|decision)
  --status <status>            Filter by status (draft|in_review|approved)
  --limit <n>                  Optional max rows (1-1000)
  --offset <n>                 Optional rows to skip (>= 0, requires --limit)

add options:
  --title <text>               Required (min 2)
  --content <markdown>         Required
  --kind <kind>                Optional (note|spec|meeting|decision, default note)
  --status <status>            Optional (draft|in_review|approved; defaults to draft for spec)
  --tags <a,b,c>               Optional comma-separated tags (stored lowercase)
  --project-id <id>            Optional; omit for a personal doc

update options (at least one):
  --title <text>
  --content <markdown>
  --kind <kind>
  --status <status>
  --clear-status               Clear status to null
  --tags <a,b,c>               Empty string clears tags
  --project-id <id>            Link to a project
  --clear-project              Unlink from its project

share options:
  --enable                     Enable public sharing (generates token if needed)
  --disable                    Disable public sharing
  --regenerate                 With --enable, rotate the share token
  --comments <on|off>          Let readers of the link see and write comments (default on)

comments options:
  --resolve <comment-id>       Mark a comment as resolved
  --reopen <comment-id>        Reopen a resolved comment
  --delete <comment-id>        Delete a comment

Examples:
  forge-cli doc add --title "Auth Spec" --content "# Overview" --kind spec --project-id <id>
  forge-cli doc list --kind spec --status in_review --json
  forge-cli doc share <id> --enable
  forge-cli doc share <id> --enable --comments off
  forge-cli doc comments <id> --resolve <comment-id>
`;

function fail(message: string, json: boolean): void {
  writeErrorOutput(message, json);
  process.exitCode = 1;
}

function readDocFlags(args: string[]): Record<string, unknown> {
  const raw: Record<string, unknown> = {};
  const title = getFlagValue(args, "--title");
  const content = getFlagValue(args, "--content");
  const projectId = getFlagValue(args, "--project-id");
  const kind = getFlagValue(args, "--kind");
  const status = getFlagValue(args, "--status");

  if (title !== undefined) raw.title = title;
  if (content !== undefined) raw.content = content;
  if (projectId !== undefined) raw.projectId = projectId;
  if (kind !== undefined) raw.kind = kind;
  if (status !== undefined) raw.status = status;
  if (hasFlag(args, "--tags")) raw.tags = parseTagsFlag(getFlagValue(args, "--tags"));

  return raw;
}

async function runAdd(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const input = parseNoteCreateInput(readDocFlags(args));

  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedNotesService();
  writeNoteOutput(await service.create(input), json);
}

async function runList(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const parsed = parseListOptions(args);
  if ("error" in parsed) {
    fail(parsed.error, json);
    return;
  }

  const options: NoteListOptions = { ...parsed.options };
  const q = getFlagValue(args, "--q");
  const tag = getFlagValue(args, "--tag");
  const projectId = getFlagValue(args, "--project-id");
  const kind = getFlagValue(args, "--kind");
  const status = getFlagValue(args, "--status");

  if (q !== undefined) options.q = q;
  if (tag !== undefined) options.tag = tag;
  if (projectId !== undefined) options.projectId = projectId;
  if (kind !== undefined) {
    const parsedKind = docKindSchema.safeParse(kind);
    if (!parsedKind.success) {
      fail(parsedKind.error.issues[0]?.message ?? "Invalid kind.", json);
      return;
    }
    options.kind = parsedKind.data;
  }
  if (status !== undefined) {
    const parsedStatus = docStatusSchema.safeParse(status);
    if (!parsedStatus.success) {
      fail(parsedStatus.error.issues[0]?.message ?? "Invalid status.", json);
      return;
    }
    options.status = parsedStatus.data;
  }

  const service = await createAuthedNotesService();
  writeNoteListOutput(await service.list(options), json);
}

async function runGet(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing doc id.\n\nUsage: forge-cli doc get <id>", json);
    return;
  }

  const service = await createAuthedNotesService();
  writeNoteOutput(await service.get(id), json);
}

async function runUpdate(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing doc id.\n\nUsage: forge-cli doc update <id> [--title …]", json);
    return;
  }

  const raw = readDocFlags(args);
  if (hasFlag(args, "--clear-project")) {
    if (raw.projectId !== undefined) {
      fail("Use either --project-id or --clear-project, not both.", json);
      return;
    }
    raw.projectId = null;
  }
  if (hasFlag(args, "--clear-status")) {
    if (raw.status !== undefined) {
      fail("Use either --status or --clear-status, not both.", json);
      return;
    }
    raw.status = null;
  }

  const input = parseNoteUpdateInput(raw);
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedNotesService();
  writeNoteOutput(await service.update(id, input), json);
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing doc id.\n\nUsage: forge-cli doc delete <id>", json);
    return;
  }

  const service = await createAuthedNotesService();
  await service.delete(id);
  writeDeletedOutput("doc", id, json);
}

async function runShare(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  if (!id) {
    fail("Missing doc id.\n\nUsage: forge-cli doc share <id> --enable|--disable [--regenerate] [--comments on|off]", json);
    return;
  }

  const flags = parseShareFlags(args);
  if ("error" in flags) {
    fail(flags.error, json);
    return;
  }

  const comments = getFlagValue(args, "--comments");
  if (hasFlag(args, "--comments") && comments !== "on" && comments !== "off") {
    fail("--comments must be on or off.", json);
    return;
  }
  if (comments !== undefined && !flags.enabled) {
    fail("Cannot combine --disable with --comments.", json);
    return;
  }

  const service = await createAuthedNotesService();
  const updated = flags.enabled
    ? await service.enableShare(id, {
        regenerate: flags.regenerate,
        commentsEnabled: comments === undefined ? undefined : comments === "on",
      })
    : await service.disableShare(id);
  writeNoteOutput(updated, json);
}

async function runComments(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const [id] = getPositionals(args);
  const resolveId = getFlagValue(args, "--resolve");
  const reopenId = getFlagValue(args, "--reopen");
  const deleteId = getFlagValue(args, "--delete");

  const actions = [resolveId, reopenId, deleteId].filter((value) => value !== undefined);
  if (actions.length > 1) {
    fail("Use only one of --resolve, --reopen, or --delete at a time.", json);
    return;
  }

  const service = await createAuthedNotesService();
  if (resolveId !== undefined) {
    writeDocCommentOutput(await service.resolveComment(resolveId, true), json);
    return;
  }
  if (reopenId !== undefined) {
    writeDocCommentOutput(await service.resolveComment(reopenId, false), json);
    return;
  }
  if (deleteId !== undefined) {
    await service.deleteComment(deleteId);
    writeDeletedOutput("comment", deleteId, json);
    return;
  }

  if (!id) {
    fail("Missing doc id.\n\nUsage: forge-cli doc comments <id>", json);
    return;
  }

  writeDocCommentListOutput(await service.listComments(id), json);
}

export async function runDoc(args: string[]): Promise<void> {
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(`${DOC_HELP}\n`);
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
    case "share":
      await runShare(rest);
      return;
    case "comments":
      await runComments(rest);
      return;
    default:
      fail(`Unknown doc command: ${subcommand}\n\n${DOC_HELP}`, hasFlag(args, "--json"));
  }
}
