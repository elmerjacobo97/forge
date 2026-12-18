import { describe, expect, it, vi } from "vitest";
import {
  ACCESS_TOKEN_KEY,
  EXPIRES_AT_KEY,
  REFRESH_TOKEN_KEY,
  createForgeSession,
  type RefreshedSession,
  type SessionStore,
} from "../src/forge-session.js";

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const store: SessionStore & { data: Map<string, string> } = {
    data,
    get: async (key) => data.get(key),
    put: async (key, value) => {
      data.set(key, value);
    },
  };
  return store;
}

const config = { url: "https://example.supabase.co", anonKey: "anon" };

describe("createForgeSession", () => {
  it("seeds from the refresh token, caches the access token, and persists the rotated token", async () => {
    const store = memoryStore();
    let currentMs = 1_000_000;
    const refresh = vi.fn(async (token: string): Promise<RefreshedSession> => ({
      accessToken: `access-for-${token}`,
      refreshToken: "seed-2",
      expiresAt: currentMs + 3_600_000,
    }));

    const session = createForgeSession({
      config,
      seedRefreshToken: "seed-1",
      store,
      now: () => currentMs,
      refresh,
    });

    await expect(session.getAccessToken()).resolves.toBe("access-for-seed-1");
    expect(store.data.get(REFRESH_TOKEN_KEY)).toBe("seed-2");
    expect(store.data.get(ACCESS_TOKEN_KEY)).toBe("access-for-seed-1");
    expect(store.data.get(EXPIRES_AT_KEY)).toBe(String(currentMs + 3_600_000));

    // Second call within TTL uses cache without refreshing again
    currentMs += 60_000;
    await expect(session.getAccessToken()).resolves.toBe("access-for-seed-1");
    expect(refresh).toHaveBeenCalledTimes(1);

    // Near expiration (within 60s buffer), refreshes using rotated token
    currentMs = 1_000_000 + 3_600_000 - 30_000;
    await expect(session.getAccessToken()).resolves.toBe("access-for-seed-2");
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("uses initialAccessToken from OAuth props without refreshing until near expiry", async () => {
    const store = memoryStore();
    let currentMs = 1_000_000;
    const refresh = vi.fn(async (token: string) => ({
      accessToken: `refreshed-${token}`,
      refreshToken: "rot-2",
      expiresAt: currentMs + 3_600_000,
    }));

    const session = createForgeSession({
      config,
      seedRefreshToken: "oauth-refresh-1",
      initialAccessToken: "oauth-access-1",
      initialExpiresAt: currentMs + 600_000,
      store,
      now: () => currentMs,
      refresh,
    });

    await expect(session.getAccessToken()).resolves.toBe("oauth-access-1");
    expect(refresh).not.toHaveBeenCalled();

    currentMs += 550_000; // within 60s buffer
    await expect(session.getAccessToken()).resolves.toBe("refreshed-oauth-refresh-1");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("deduplicates concurrent refresh calls so parallel tool calls never reuse a refresh token", async () => {
    const store = memoryStore();
    const currentMs = 1_000_000;
    let resolveRefresh!: (value: RefreshedSession) => void;
    const refresh = vi.fn(
      () =>
        new Promise<RefreshedSession>((resolve) => {
          resolveRefresh = resolve;
        }),
    );

    const session = createForgeSession({
      config,
      seedRefreshToken: "seed-1",
      store,
      now: () => currentMs,
      refresh,
    });

    const pending = Promise.all([
      session.getAccessToken(),
      session.getAccessToken(),
      session.getAccessToken(),
    ]);

    await new Promise((r) => setTimeout(r, 0));
    expect(refresh).toHaveBeenCalledTimes(1);

    resolveRefresh({
      accessToken: "shared-access",
      refreshToken: "seed-2",
      expiresAt: currentMs + 3_600_000,
    });

    await expect(pending).resolves.toEqual(["shared-access", "shared-access", "shared-access"]);
    expect(store.data.get(REFRESH_TOKEN_KEY)).toBe("seed-2");
  });

  it("falls back to the seed token when the stored token fails", async () => {
    const store = memoryStore({ [REFRESH_TOKEN_KEY]: "stale" });
    const attempted: string[] = [];
    const session = createForgeSession({
      config,
      seedRefreshToken: "seed-1",
      store,
      refresh: async (token) => {
        attempted.push(token);
        if (token === "stale") throw new Error("invalid refresh token");
        return { accessToken: "access-fresh", refreshToken: "seed-2" };
      },
    });

    await expect(session.getAccessToken()).resolves.toBe("access-fresh");
    expect(attempted).toEqual(["stale", "seed-1"]);
    expect(store.data.get(REFRESH_TOKEN_KEY)).toBe("seed-2");
  });

  it("throws an actionable re-authentication error when every candidate fails", async () => {
    const store = memoryStore({ [REFRESH_TOKEN_KEY]: "stale" });
    const session = createForgeSession({
      config,
      seedRefreshToken: "seed-1",
      store,
      refresh: async () => {
        throw new Error("invalid refresh token");
      },
    });

    await expect(session.getAccessToken()).rejects.toThrow(/Re-authenticate the Forge MCP server/);
  });
});
