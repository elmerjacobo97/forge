import { createAuthedClient } from "../supabase.js";
import { throwIfError } from "@forge/core";

const WHOAMI_HELP = `Usage:
  forge-cli whoami

Shows the currently authenticated Supabase user.

Options:
  --help    Show this help
`;

export async function runWhoami(args: string[]): Promise<void> {
  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(`${WHOAMI_HELP}\n`);
    return;
  }

  const { client, session } = await createAuthedClient();
  const response = await client.auth.getUser(session.accessToken);
  throwIfError(response.error, "Failed to get current user.");
  const user = response.data.user;
  if (!user) throw new Error("Failed to get current user.");
  const metadata = user.user_metadata;
  const name = typeof metadata?.name === "string" ? metadata.name : undefined;

  process.stdout.write(
    `id:    ${user.id}\n` + `email: ${user.email}\n` + `name:  ${name || "(none)"}\n`,
  );
}
