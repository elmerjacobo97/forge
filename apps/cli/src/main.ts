import { runDoc } from "./commands/doc.js";
import { runInit } from "./commands/init.js";
import { runLog } from "./commands/log.js";
import { runLogin } from "./commands/login.js";
import { runLogout } from "./commands/logout.js";
import { runPost } from "./commands/post.js";
import { runProject } from "./commands/project.js";
import { runResource } from "./commands/resource.js";
import { runTicket } from "./commands/ticket.js";
import { runWhoami } from "./commands/whoami.js";
import { writeErrorOutput } from "./format.js";
import { getCliVersion } from "./version.js";

const HELP = `forge-cli — Forge CLI

Usage:
  forge-cli --help
  forge-cli --version
  forge-cli <command>

Commands:
  init      Write Supabase config to ~/.forge/config.json
  login     Sign in with email/password
  logout    Sign out and clear local session
  whoami    Show the authenticated user
  resource  Manage developer resources (create|list|get|update|delete)
  bookmark  Alias for resource
  doc       Manage docs & specs (add|list|get|update|delete|share|comments)
  note      Alias for doc
  log       Manage work logs (add|list|get|update|delete)
  post      Manage TikTok posts (create|list|get|update|delete)
  project   Manage Dev Board projects (create|list|get|update|share|delete)
  ticket    Manage Dev Board tickets (create|list|get|update|delete|move|next|comment|comments|report)

Options:
  -h, --help       Show this help
  -v, --version    Show CLI version
`;

async function main(argv: string[]): Promise<void> {
  let args = argv.slice(2);
  // pnpm run sometimes forwards a literal "--" before the command args
  if (args[0] === "--") args = args.slice(1);

  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(`${HELP}\n`);
    return;
  }

  if (args[0] === "--version" || args[0] === "-v") {
    process.stdout.write(`${getCliVersion()}\n`);
    return;
  }

  const [command, ...rest] = args;

  switch (command) {
    case "init":
      await runInit(rest);
      return;
    case "login":
      await runLogin(rest);
      return;
    case "logout":
      await runLogout(rest);
      return;
    case "whoami":
      await runWhoami(rest);
      return;
    case "bookmark":
    case "resource":
      await runResource(rest);
      return;
    case "doc":
    case "note":
      await runDoc(rest);
      return;
    case "log":
      await runLog(rest);
      return;
    case "post":
      await runPost(rest);
      return;
    case "project":
      await runProject(rest);
      return;
    case "ticket":
      await runTicket(rest);
      return;
    default:
      process.stderr.write(`Unknown command: ${command}\n\n${HELP}\n`);
      process.exitCode = 1;
  }
}

main(process.argv).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const json = process.argv.includes("--json");
  writeErrorOutput(json ? message : `Error: ${message}`, json);
  process.exitCode = 1;
});
