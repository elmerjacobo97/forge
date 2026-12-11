import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_TIME_ZONE,
  createDevBoardService,
  createForgeClient,
  createIdeasService,
  createJournalService,
  createNotesService,
  createProjectMapService,
  createProjectsService,
  createResourcesService,
} from "@forge/core";
import type { ForgeConfig, ForgeSession } from "@forge/core";
import { readConfig } from "./config.js";
import { readSession, writeSession } from "./session.js";

function asRecord(value: unknown, context: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    throw new Error(`${context} returned an invalid response.`);
  }
  return value as Record<string, unknown>;
}

function requiredString(record: Record<string, unknown>, key: string, context: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${context} response is missing ${key}.`);
  }
  return value;
}

function parseAuthSession(
  value: unknown,
  context: string,
  fallbackRefreshToken?: string,
): ForgeSession {
  const record = asRecord(value, context);
  const user = asRecord(record.user, context);
  const session = asRecord(record.session, context);
  return {
    userId: requiredString(user, "id", context),
    accessToken: requiredString(session, "access_token", context),
    refreshToken:
      typeof session.refresh_token === "string" && session.refresh_token.length > 0
        ? session.refresh_token
        : (fallbackRefreshToken ?? requiredString(session, "refresh_token", context)),
  };
}

export async function requireConfig(): Promise<ForgeConfig> {
  const config = await readConfig();
  if (!config) {
    throw new Error("No config found. Run: forge-cli init --from-web-env  (or forge-cli init)");
  }
  return config;
}

export async function requireSession(): Promise<ForgeSession> {
  const session = await readSession();
  if (!session) throw new Error("Not logged in. Run: forge-cli login");
  return session;
}

export function createClient(config: ForgeConfig, accessToken?: string): SupabaseClient {
  return createForgeClient(config, accessToken);
}

export async function createAuthedClient(): Promise<{
  config: ForgeConfig;
  session: ForgeSession;
  client: SupabaseClient;
}> {
  const config = await requireConfig();
  const currentSession = await requireSession();
  const refreshClient = createClient(config);
  const { data, error } = await refreshClient.auth.refreshSession({
    refresh_token: currentSession.refreshToken,
  });
  if (error) throw new Error(error.message);

  const session = parseAuthSession(data as unknown, "Session refresh", currentSession.refreshToken);
  await writeSession(session);
  return { config, session, client: createClient(config, session.accessToken) };
}

export async function createAuthedResourcesService() {
  const { client } = await createAuthedClient();
  return createResourcesService({ client });
}

export async function createAuthedIdeasService() {
  const { client } = await createAuthedClient();
  return createIdeasService({ client });
}

export async function createAuthedNotesService() {
  const { client } = await createAuthedClient();
  return createNotesService({ client });
}

export function journalTimeZone(): string {
  return process.env.FORGE_TIME_ZONE || DEFAULT_TIME_ZONE;
}

export async function createAuthedJournalService() {
  const { client } = await createAuthedClient();
  return createJournalService({ client, timeZone: journalTimeZone() });
}

export async function createAuthedDevBoardService() {
  const { client } = await createAuthedClient();
  return createDevBoardService({ client });
}

export async function createAuthedProjectsService() {
  const { client } = await createAuthedClient();
  return createProjectsService({ client });
}

export async function createAuthedProjectMapService() {
  const { client } = await createAuthedClient();
  return createProjectMapService({ client });
}

export async function createEmailPasswordSession(params: {
  config: ForgeConfig;
  email: string;
  password: string;
}): Promise<ForgeSession> {
  const client = createClient(params.config);
  const { data, error } = await client.auth.signInWithPassword({
    email: params.email,
    password: params.password,
  });
  if (error) throw new Error(error.message);
  return parseAuthSession(data as unknown, "Login");
}
