import { afterEach, describe, expect, it, vi } from "vitest";
import supabaseAuthHandler from "../src/supabase-auth-handler.js";

function createMockKv() {
  const map = new Map<string, string>();
  return {
    map,
    get: vi.fn(async (key: string, type?: string) => {
      const value = map.get(key);
      if (value === undefined) return null;
      return type === "json" ? JSON.parse(value) : value;
    }),
    put: vi.fn(async (key: string, value: string) => {
      map.set(key, value);
    }),
    delete: vi.fn(async (key: string) => {
      map.delete(key);
    }),
  };
}

function createEnv() {
  const kv = createMockKv();
  const oauthProvider = {
    parseAuthRequest: vi.fn(async () => ({
      clientId: "client-1",
      redirectUri: "http://127.0.0.1:4321/cb",
      scope: ["mcp"],
      state: "client-state",
      responseType: "code",
    })),
    completeAuthorization: vi.fn(async () => ({
      redirectTo: "http://127.0.0.1:4321/cb?code=mcp-code&state=client-state",
    })),
  };

  return {
    kv,
    oauthProvider,
    env: {
      MCP_OBJECT: {} as DurableObjectNamespace,
      OAUTH_KV: kv as unknown as KVNamespace,
      OAUTH_PROVIDER: oauthProvider as unknown as Parameters<typeof supabaseAuthHandler.fetch>[1]["OAUTH_PROVIDER"],
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      ALLOWED_GITHUB_LOGIN: "elmerjacobo97",
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("supabaseAuthHandler", () => {
  it("redirects /authorize to Supabase GitHub OAuth with PKCE and completes /callback with Supabase session props", async () => {
    const { env, oauthProvider } = createEnv();

    const authResponse = await supabaseAuthHandler.fetch(
      new Request("https://forge-mcp.example.workers.dev/authorize?client_id=client-1"),
      env,
    );

    expect(authResponse.status).toBe(302);
    const location = new URL(authResponse.headers.get("location")!);
    expect(location.origin).toBe("https://example.supabase.co");
    expect(location.pathname).toBe("/auth/v1/authorize");
    expect(location.searchParams.get("provider")).toBe("github");
    expect(location.searchParams.get("code_challenge_method")).toBe("s256");
    expect(location.searchParams.get("code_challenge")).toBeTruthy();

    const redirectTo = new URL(location.searchParams.get("redirect_to")!);
    const state = redirectTo.searchParams.get("state")!;
    expect(state).toHaveLength(64);

    const cookie = authResponse.headers.get("set-cookie")!;
    expect(cookie).toContain(`__Host-CONSENTED_STATE=${state}`);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: "sb-access-1",
          refresh_token: "sb-refresh-1",
          expires_at: 2_000_000_000,
          user: {
            id: "user-uuid-1",
            user_metadata: { user_name: "elmerjacobo97" },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const callbackResponse = await supabaseAuthHandler.fetch(
      new Request(
        `https://forge-mcp.example.workers.dev/callback?state=${state}&code=supabase-pkce-code`,
        { headers: { cookie: `__Host-CONSENTED_STATE=${state}` } },
      ),
      env,
    );

    expect(callbackResponse.status).toBe(302);
    expect(callbackResponse.headers.get("location")).toBe(
      "http://127.0.0.1:4321/cb?code=mcp-code&state=client-state",
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(oauthProvider.completeAuthorization).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-uuid-1",
        props: expect.objectContaining({
          login: "elmerjacobo97",
          userId: "user-uuid-1",
          supabaseAccessToken: "sb-access-1",
          supabaseRefreshToken: "sb-refresh-1",
          supabaseExpiresAt: 2_000_000_000 * 1000,
        }),
      }),
    );
  });

  it("rejects unauthorized GitHub accounts with 403", async () => {
    const { env, oauthProvider } = createEnv();

    const authResponse = await supabaseAuthHandler.fetch(
      new Request("https://forge-mcp.example.workers.dev/authorize?client_id=client-1"),
      env,
    );
    const redirectTo = new URL(
      new URL(authResponse.headers.get("location")!).searchParams.get("redirect_to")!,
    );
    const state = redirectTo.searchParams.get("state")!;

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: "sb-access-1",
          refresh_token: "sb-refresh-1",
          expires_in: 3600,
          user: {
            id: "other-user",
            user_metadata: { user_name: "intruder" },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const callbackResponse = await supabaseAuthHandler.fetch(
      new Request(
        `https://forge-mcp.example.workers.dev/callback?state=${state}&code=supabase-pkce-code`,
        { headers: { cookie: `__Host-CONSENTED_STATE=${state}` } },
      ),
      env,
    );

    expect(callbackResponse.status).toBe(403);
    expect(oauthProvider.completeAuthorization).not.toHaveBeenCalled();
  });

  it("rejects callback when state cookie does not match", async () => {
    const { env } = createEnv();

    const response = await supabaseAuthHandler.fetch(
      new Request("https://forge-mcp.example.workers.dev/callback?state=abc&code=123", {
        headers: { cookie: "__Host-CONSENTED_STATE=wrong" },
      }),
      env,
    );

    expect(response.status).toBe(400);
  });
});
