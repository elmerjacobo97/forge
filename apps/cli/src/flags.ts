import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import type { ListOptions } from "@forge/core";

export function getFlagValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) return undefined;
  return value;
}

export function getFlagValues(args: string[], name: string): string[] {
  const values: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== name) continue;
    const value = args[i + 1];
    if (value && !value.startsWith("--")) values.push(value);
  }
  return values;
}

export function getFlagPair(args: string[], name: string): [string, string] | undefined {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const first = args[index + 1];
  const second = args[index + 2];
  if (!first || first.startsWith("--") || !second || second.startsWith("--")) {
    return undefined;
  }
  return [first, second];
}

export function hasFlag(args: string[], name: string): boolean {
  return args.includes(name);
}

/** Flags that do not take a following value (must not steal positionals). */
export const BOOLEAN_FLAGS = new Set([
  "--json",
  "--help",
  "-h",
  "--clear-branch",
  "--clear-pr-url",
  "--clear-responsible",
  "--clear-start-date",
  "--clear-due-date",
  "--clear-complexity",
  "--remove-last",
  "--clear-project",
  "--clear-duration",
  "--clear-notes",
  "--idea",
  "--scheduled",
  "--latest-first",
  "--enable",
  "--disable",
  "--regenerate",
]);

export function getPositionals(args: string[]): string[] {
  const positionals: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("-")) {
      if (!BOOLEAN_FLAGS.has(arg)) {
        const arity = arg === "--update-entry" ? 2 : 1;
        for (let valueIndex = 0; valueIndex < arity; valueIndex += 1) {
          const next = args[i + 1];
          // A bare "-" is a value: it means stdin.
          if (!next || (next.startsWith("-") && next !== "-")) break;
          i += 1;
        }
      }
      continue;
    }
    positionals.push(arg);
  }
  return positionals;
}

/** Parse the `share` flags used by both `doc share` and `project share`. */
export function parseShareFlags(
  args: string[],
): { enabled: boolean; regenerate: boolean } | { error: string } {
  const enable = hasFlag(args, "--enable");
  const disable = hasFlag(args, "--disable");
  const regenerate = hasFlag(args, "--regenerate");

  if (enable && disable) return { error: "Use either --enable or --disable, not both." };
  if (disable && regenerate) return { error: "Cannot combine --disable with --regenerate." };
  if (!enable && !disable && !regenerate) {
    return { error: "Specify --enable, --disable, or --regenerate." };
  }
  return { enabled: !disable, regenerate };
}

/** Parse `--tags a,b,c` into a trimmed string array. */
export function parseTagsFlag(raw: string | undefined): string[] {
  if (raw == null || raw.trim() === "") return [];
  return raw
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

const MINUTES_DURATION_PATTERN = /^(?:(\d+)h)?(?:(\d+)m)?$/i;
const INTEGER_MINUTES_PATTERN = /^\d+$/;

/** Parse duration minutes from `15m`, `1h`, `1h30m`, or integer minutes (`1..1440`). */
export function parseDurationMinutes(raw: string): number | { error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { error: "Duration must be between 1 and 1440 minutes (e.g. 15m, 1h, 1h30m, or 45)." };
  }

  let minutes: number;
  if (INTEGER_MINUTES_PATTERN.test(trimmed)) {
    minutes = Number(trimmed);
  } else {
    const match = trimmed.match(MINUTES_DURATION_PATTERN);
    if (!match || (match[1] === undefined && match[2] === undefined)) {
      return {
        error: "Duration must be between 1 and 1440 minutes (e.g. 15m, 1h, 1h30m, or 45).",
      };
    }
    minutes = Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0);
  }

  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    return { error: "Duration must be between 1 and 1440 minutes (e.g. 15m, 1h, 1h30m, or 45)." };
  }

  return minutes;
}

export function parseListOptions(args: string[]): { options: ListOptions } | { error: string } {
  const options: ListOptions = {};

  if (hasFlag(args, "--limit")) {
    const raw = getFlagValue(args, "--limit");
    if (raw === undefined) {
      return { error: "--limit requires a value." };
    }
    const limit = Number(raw);
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
      return { error: "--limit must be an integer between 1 and 1000." };
    }
    options.limit = limit;
  }

  if (hasFlag(args, "--offset")) {
    const raw = getFlagValue(args, "--offset");
    if (raw === undefined) {
      return { error: "--offset requires a value." };
    }
    const offset = Number(raw);
    if (!Number.isInteger(offset) || offset < 0) {
      return { error: "--offset must be an integer greater than or equal to 0." };
    }
    if (options.limit === undefined) {
      return { error: "--offset requires --limit." };
    }
    options.offset = offset;
  }

  return { options };
}

export async function promptText(question: string): Promise<string> {
  const rl = createInterface({ input, output });
  try {
    const answer = await rl.question(question);
    return answer.trim();
  } finally {
    rl.close();
  }
}

/** Prompt for a secret without echoing characters (TTY only). */
export async function promptSecret(question: string): Promise<string> {
  if (!input.isTTY || !output.isTTY) {
    return promptText(question);
  }

  output.write(question);

  return new Promise((resolve, reject) => {
    const wasRaw = input.isRaw;
    input.setRawMode(true);
    input.resume();

    let value = "";

    const cleanup = () => {
      input.off("data", onData);
      input.setRawMode(wasRaw ?? false);
      input.pause();
    };

    const onData = (chunk: Buffer) => {
      const char = chunk.toString("utf8");

      if (char === "\n" || char === "\r" || char === "\u0004") {
        cleanup();
        output.write("\n");
        resolve(value);
        return;
      }

      if (char === "\u0003") {
        cleanup();
        output.write("\n");
        reject(new Error("Cancelled."));
        return;
      }

      if (char === "\u007f" || char === "\b") {
        value = value.slice(0, -1);
        return;
      }

      value += char;
    };

    input.on("data", onData);
  });
}
