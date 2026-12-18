import { createForgeClient } from "@forge/core";
import type { ForgeConfig } from "@forge/core";

export const REFRESH_TOKEN_KEY = "forge.refreshToken";
export const ACCESS_TOKEN_KEY = "forge.accessToken";
export const EXPIRES_AT_KEY = "forge.expiresAt";

const REFRESH_BUFFER_MS = 60_000;
const FALLBACK_TTL_MS = 50 * 60_000;

export interface SessionStore {
  get(key: string): Promise<string | undefined>;
  put(key: string, value: string): Promise<void>;
}

export interface RefreshedSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
}

export interface ForgeSessionOptions {
  config: ForgeConfig;
  seedRefreshToken?: string;
  initialAccessToken?: string;
  initialExpiresAt?: number;
  store: SessionStore;
  now?: () => number;
  refresh?: (refreshToken: string) => Promise<RefreshedSession>;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parseRefreshedSession(value: unknown, nowMs: number): RefreshedSession {
  if (typeof value !== "object" || value === null) {
    throw new Error("Session refresh returned an invalid response.");
  }

  const record = value as Record<string, unknown>;
  if (typeof record.session !== "object" || record.session === null) {
    throw new Error("Session refresh response is missing session.");
  }

  const session = record.session as Record<string, unknown>;
  const accessToken = session.access_token;
  if (typeof accessToken !== "string" || accessToken.length === 0) {
    throw new Error("Session refresh response is missing access_token.");
  }

  let expiresAt: number | undefined;
  if (typeof session.expires_at === "number" && Number.isFinite(session.expires_at)) {
    expiresAt = session.expires_at * 1000;
  } else if (typeof session.expires_in === "number" && Number.isFinite(session.expires_in)) {
    expiresAt = nowMs + session.expires_in * 1000;
  }

  return {
    accessToken,
    refreshToken:
      typeof session.refresh_token === "string" && session.refresh_token.length > 0
        ? session.refresh_token
        : undefined,
    expiresAt,
  };
}

async function refreshWithSdk(
  config: ForgeConfig,
  refreshToken: string,
  nowMs: number,
): Promise<RefreshedSession> {
  const client = createForgeClient(config);
  const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });
  if (error) throw new Error(error.message);
  return parseRefreshedSession(data, nowMs);
}

function isUsableToken(accessToken: string | undefined, expiresAt: number, nowMs: number): boolean {
  return Boolean(accessToken) && Number.isFinite(expiresAt) && nowMs + REFRESH_BUFFER_MS < expiresAt;
}

export function createForgeSession(options: ForgeSessionOptions) {
  const now = options.now ?? (() => Date.now());
  const refresh =
    options.refresh ??
    ((refreshToken: string) => refreshWithSdk(options.config, refreshToken, now()));

  let cachedAccessToken = options.initialAccessToken;
  let cachedExpiresAt = options.initialExpiresAt ?? 0;
  let inFlightRefresh: Promise<string> | null = null;

  async function saveSession(next: RefreshedSession, previousRefreshToken: string): Promise<string> {
    const expiresAt = next.expiresAt ?? now() + FALLBACK_TTL_MS;
    cachedAccessToken = next.accessToken;
    cachedExpiresAt = expiresAt;

    await Promise.all([
      options.store.put(ACCESS_TOKEN_KEY, next.accessToken),
      options.store.put(EXPIRES_AT_KEY, String(expiresAt)),
      next.refreshToken && next.refreshToken !== previousRefreshToken
        ? options.store.put(REFRESH_TOKEN_KEY, next.refreshToken)
        : Promise.resolve(),
    ]);

    return next.accessToken;
  }

  async function refreshLocked(): Promise<string> {
    // Re-check persisted cache in case another wake already stored a valid token.
    const [storedAccess, storedExpiresRaw, storedRefresh] = await Promise.all([
      options.store.get(ACCESS_TOKEN_KEY),
      options.store.get(EXPIRES_AT_KEY),
      options.store.get(REFRESH_TOKEN_KEY),
    ]);

    const storedExpires = storedExpiresRaw ? Number(storedExpiresRaw) : 0;
    if (isUsableToken(storedAccess, storedExpires, now())) {
      cachedAccessToken = storedAccess;
      cachedExpiresAt = storedExpires;
      return storedAccess!;
    }

    const candidates: string[] = [];
    if (storedRefresh) candidates.push(storedRefresh);
    if (options.seedRefreshToken && options.seedRefreshToken !== storedRefresh) {
      candidates.push(options.seedRefreshToken);
    }

    if (candidates.length === 0) {
      throw new Error(
        "Forge session is missing. Re-authenticate the Forge MCP server in your client (/mcp).",
      );
    }

    let lastError: unknown;
    for (const candidate of candidates) {
      try {
        const next = await refresh(candidate);
        return await saveSession(next, candidate);
      } catch (error) {
        lastError = error;
      }
    }

    throw new Error(
      `Forge session refresh failed: ${errorMessage(lastError)}. ` +
        "Re-authenticate the Forge MCP server in your client (/mcp).",
    );
  }

  async function getAccessToken(): Promise<string> {
    if (isUsableToken(cachedAccessToken, cachedExpiresAt, now())) {
      return cachedAccessToken!;
    }

    if (!inFlightRefresh) {
      inFlightRefresh = refreshLocked().finally(() => {
        inFlightRefresh = null;
      });
    }

    return inFlightRefresh;
  }

  return { getAccessToken };
}

export type ForgeSession = ReturnType<typeof createForgeSession>;
