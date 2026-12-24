import { readFile } from "node:fs/promises";
import { text } from "node:stream/consumers";
import {
  parsePostCreateInput,
  parsePostUpdateInput,
  POST_BLOG_STATUSES,
  POST_FORMATS,
  POST_STATUSES,
  postDateSchema,
  postStatusSchema,
} from "@forge/core";
import type { PostFields, PostListOptions } from "@forge/core";
import { getFlagValue, getPositionals, hasFlag, parseListOptions } from "../flags.js";
import {
  writeDeletedOutput,
  writeErrorOutput,
  writePostListOutput,
  writePostOutput,
} from "../format.js";
import { createAuthedPostsService } from "../supabase.js";

const FIELD_BY_FLAG = {
  title: "title",
  account: "account",
  date: "scheduledOn",
  time: "scheduledTime",
  format: "format",
  "post-title": "postTitle",
  caption: "caption",
  "pinned-comment": "pinnedComment",
  asset: "assetPath",
  music: "music",
  keyword: "keyword",
  context: "context",
  source: "sourceUrl",
  pillar: "pillar",
  category: "category",
  goal: "goal",
  blog: "blogStatus",
  notes: "notes",
  views: "views",
  likes: "likes",
  comments: "comments",
  shares: "shares",
} as const satisfies Record<string, keyof PostFields>;

type FieldFlag = keyof typeof FIELD_BY_FLAG;

const FIELD_FLAGS = Object.keys(FIELD_BY_FLAG) as FieldFlag[];
const NUMBER_FLAGS: ReadonlySet<FieldFlag> = new Set(["views", "likes", "comments", "shares"]);

const POST_HELP = `Usage:
  forge-cli post <command> [options]

Commands:
  create    Create a TikTok post
  list      List posts, earliest date first (no caption or notes)
  get       Get a post by id, with every text
  update    Update a post by id
  delete    Delete a post by id

Shared options:
  --json                               Emit JSON instead of text

list options:
  --account <name>                     Filter by account (e.g. @name)
  --status <status>                    Filter by state (${POST_STATUSES.join("|")})
  --from <date>                        Only posts on or after this date (YYYY-MM-DD)
  --to <date>                          Only posts on or before this date (YYYY-MM-DD)
  --q <text>                           Search title, caption, keyword, and notes
  --latest-first                       Latest date first
  --limit <n>                          Optional max rows (1-1000)
  --offset <n>                         Optional rows to skip (>= 0, requires --limit)

create and update options:
  --title <text>                       Topic (required on create, or pass as first positional)
  --account <name>                     Account (required on create)
  --idea | --scheduled                 State (default on create: idea; --scheduled needs a date)
  --date <date>                        Local date (YYYY-MM-DD)
  --time <time>                        Local time (HH:MM)
  --format <format>                    ${POST_FORMATS.join("|")}
  --post-title <text>                  TikTok title
  --caption <text>                     TikTok description
  --pinned-comment <text>              Pinned comment
  --asset <path>                       File to upload
  --notes <markdown>                   Angle, hooks, things to check
  --music, --keyword, --context, --source <url>, --pillar, --category, --goal
  --blog <status>                      ${POST_BLOG_STATUSES.join("|")}
  --views, --likes, --comments, --shares <n>
  --input <file|->                     Read fields from a JSON file, or from stdin with "-".
                                       Best for captions: the shell does not change the text.
                                       Uses the field names of "post get --json". Flags win.

update options:
  --clear <a,b>                        Empty these options (e.g. --clear music,time)

A scheduled post becomes published by itself when its date passes (Lima time).

Examples:
  forge-cli post create "ripgrep" --account @name --date 2027-01-17 --time 12:30 --scheduled
  forge-cli post create --input post.json --json
  forge-cli post list --status idea --json
  forge-cli post update <id> --date 2027-01-20
`;

type RawFields = Record<string, unknown>;

function fail(message: string, json: boolean): void {
  writeErrorOutput(message, json);
  process.exitCode = 1;
}

function readPostFlags(args: string[]): RawFields {
  const raw: RawFields = {};

  for (const flag of FIELD_FLAGS) {
    if (!hasFlag(args, `--${flag}`)) continue;
    const value = getFlagValue(args, `--${flag}`);
    if (value === undefined) throw new Error(`--${flag} requires a value.`);
    raw[FIELD_BY_FLAG[flag]] = NUMBER_FLAGS.has(flag) ? Number(value) : value;
  }

  const idea = hasFlag(args, "--idea");
  const scheduled = hasFlag(args, "--scheduled");
  if (idea && scheduled) throw new Error("Use either --idea or --scheduled, not both.");
  if (idea || scheduled) raw.isScheduled = scheduled;

  return raw;
}

async function readInputFile(args: string[]): Promise<RawFields> {
  if (!hasFlag(args, "--input")) return {};
  const path = getFlagValue(args, "--input");
  if (path === undefined) throw new Error('--input requires a file path, or "-" for stdin.');

  const content = path === "-" ? await text(process.stdin) : await readFile(path, "utf8");
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch {
    throw new Error("--input is not valid JSON.");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("--input must be a JSON object.");
  }
  return value as RawFields;
}

function readClearedFields(args: string[], provided: RawFields): RawFields {
  if (!hasFlag(args, "--clear")) return {};
  const value = getFlagValue(args, "--clear");
  if (value === undefined) throw new Error("--clear requires a list of options.");

  const cleared: RawFields = {};
  for (const name of value.split(",").map((part) => part.trim())) {
    if (!FIELD_FLAGS.includes(name as FieldFlag)) {
      throw new Error(`--clear does not know "${name}". Use: ${FIELD_FLAGS.join(", ")}.`);
    }
    const field = FIELD_BY_FLAG[name as FieldFlag];
    if (provided[field] !== undefined) {
      throw new Error(`Cannot set and clear ${name} in the same update.`);
    }
    cleared[field] = null;
  }
  return cleared;
}

async function runCreate(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const raw = { ...(await readInputFile(args)), ...readPostFlags(args) };
  if (raw.title === undefined) {
    const [positionalTitle] = getPositionals(args);
    if (positionalTitle) raw.title = positionalTitle;
  }

  const input = parsePostCreateInput(raw);
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedPostsService();
  writePostOutput(await service.create(input), json);
}

function readListOptions(args: string[]): PostListOptions {
  const parsed = parseListOptions(args);
  if ("error" in parsed) throw new Error(parsed.error);

  const options: PostListOptions = { ...parsed.options };
  const account = getFlagValue(args, "--account");
  const q = getFlagValue(args, "--q");
  if (account !== undefined) options.account = account;
  if (q !== undefined) options.q = q;
  if (hasFlag(args, "--latest-first")) options.descending = true;

  if (hasFlag(args, "--status")) {
    const status = postStatusSchema.safeParse(getFlagValue(args, "--status"));
    if (!status.success) throw new Error(status.error.issues[0].message);
    options.status = status.data;
  }
  for (const bound of ["from", "to"] as const) {
    if (!hasFlag(args, `--${bound}`)) continue;
    const date = postDateSchema.safeParse(getFlagValue(args, `--${bound}`));
    if (!date.success) throw new Error(`--${bound}: ${date.error.issues[0].message}`);
    options[bound] = date.data;
  }
  return options;
}

async function runList(args: string[]): Promise<void> {
  const options = readListOptions(args);
  const service = await createAuthedPostsService();
  writePostListOutput(await service.list(options), hasFlag(args, "--json"));
}

function readPostId(args: string[], command: string): string {
  const [id] = getPositionals(args);
  if (!id) throw new Error(`Missing post id.\n\nUsage: forge-cli post ${command} <id>`);
  return id;
}

async function runGet(args: string[]): Promise<void> {
  const id = readPostId(args, "get");
  const service = await createAuthedPostsService();
  writePostOutput(await service.get(id), hasFlag(args, "--json"));
}

async function runUpdate(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json");
  const id = readPostId(args, "update");
  const provided = { ...(await readInputFile(args)), ...readPostFlags(args) };

  const input = parsePostUpdateInput({ ...provided, ...readClearedFields(args, provided) });
  if ("error" in input) {
    fail(input.error, json);
    return;
  }

  const service = await createAuthedPostsService();
  writePostOutput(await service.update(id, input), json);
}

async function runDelete(args: string[]): Promise<void> {
  const id = readPostId(args, "delete");
  const service = await createAuthedPostsService();
  await service.delete(id);
  writeDeletedOutput("post", id, hasFlag(args, "--json"));
}

export async function runPost(args: string[]): Promise<void> {
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(`${POST_HELP}\n`);
    return;
  }

  const [subcommand, ...rest] = args;
  const commands: Record<string, (args: string[]) => Promise<void>> = {
    create: runCreate,
    list: runList,
    get: runGet,
    update: runUpdate,
    delete: runDelete,
  };
  const json = hasFlag(args, "--json");
  const run = Object.hasOwn(commands, subcommand) ? commands[subcommand] : undefined;
  if (!run) {
    fail(`Unknown post command: ${subcommand}\n\n${POST_HELP}`, json);
    return;
  }

  try {
    await run(rest);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error), json);
  }
}
