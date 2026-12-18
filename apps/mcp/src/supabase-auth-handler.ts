import type { AuthRequest, OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import type { Env } from "./env.js";

const STATE_TTL_SECONDS = 600;
const STATE_COOKIE = "__Host-CONSENTED_STATE";

export interface ForgeMcpProps extends Record<string, unknown> {
  login: string;
  userId?: string;
  supabaseAccessToken?: string;
  supabaseRefreshToken?: string;
  supabaseExpiresAt?: number;
}

type OAuthEnv = Env & { OAUTH_PROVIDER: OAuthHelpers };

interface StoredState {
  oauthReqInfo: AuthRequest;
  codeVerifier: string;
}

interface SupabasePkceSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  userId: string;
  githubLogin: string;
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function generateCodeVerifier(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return base64UrlEncode(new Uint8Array(digest));
}

function stateKey(state: string): string {
  return `oauth:state:${state}`;
}

function parseCookies(header: string | null): Map<string, string> {
  const cookies = new Map<string, string>();
  if (!header) return cookies;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    cookies.set(part.slice(0, index).trim(), part.slice(index + 1).trim());
  }
  return cookies;
}

function sessionCookie(state: string): string {
  return `${STATE_COOKIE}=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${STATE_TTL_SECONDS}`;
}

function clearSessionCookie(): string {
  return `${STATE_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

function textResponse(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "set-cookie": clearSessionCookie() },
  });
}

function errorResponse(caught: unknown): Response {
  const maybeResponse = caught as { toResponse?: () => Response };
  if (typeof maybeResponse.toResponse === "function") return maybeResponse.toResponse();
  const message = caught instanceof Error ? caught.message : "Invalid authorization request.";
  return new Response(message, {
    status: 400,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

function extractGithubLogin(user: unknown): string | null {
  if (typeof user !== "object" || user === null) return null;
  const record = user as Record<string, unknown>;

  const meta = record.user_metadata;
  if (typeof meta === "object" && meta !== null) {
    const metaRecord = meta as Record<string, unknown>;
    for (const key of ["user_name", "preferred_username"]) {
      const value = metaRecord[key];
      if (typeof value === "string" && value.trim().length > 0) return value.trim();
    }
  }

  const identities = record.identities;
  if (Array.isArray(identities)) {
    for (const identity of identities) {
      if (typeof identity !== "object" || identity === null) continue;
      const idRecord = identity as Record<string, unknown>;
      if (idRecord.provider !== "github") continue;
      const data = idRecord.identity_data;
      if (typeof data === "object" && data !== null) {
        const dataRecord = data as Record<string, unknown>;
        for (const key of ["user_name", "preferred_username"]) {
          const value = dataRecord[key];
          if (typeof value === "string" && value.trim().length > 0) return value.trim();
        }
      }
    }
  }

  return null;
}

async function exchangeSupabasePkceCode(
  env: OAuthEnv,
  code: string,
  codeVerifier: string,
): Promise<SupabasePkceSession> {
  const tokenUrl = new URL("/auth/v1/token", env.SUPABASE_URL);
  tokenUrl.searchParams.set("grant_type", "pkce");

  const response = await fetch(tokenUrl.href, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      auth_code: code,
      code_verifier: codeVerifier,
    }),
  });

  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const detail =
      typeof body.error_description === "string"
        ? body.error_description
        : typeof body.msg === "string"
          ? body.msg
          : typeof body.error === "string"
            ? body.error
            : `HTTP ${response.status}`;
    throw new Error(`Supabase PKCE exchange failed: ${detail}`);
  }

  const accessToken = body.access_token;
  const refreshToken = body.refresh_token;
  if (typeof accessToken !== "string" || accessToken.length === 0) {
    throw new Error("Supabase PKCE exchange returned no access_token.");
  }
  if (typeof refreshToken !== "string" || refreshToken.length === 0) {
    throw new Error("Supabase PKCE exchange returned no refresh_token.");
  }

  const nowMs = Date.now();
  const expiresAt =
    typeof body.expires_at === "number" && Number.isFinite(body.expires_at)
      ? body.expires_at * 1000
      : typeof body.expires_in === "number" && Number.isFinite(body.expires_in)
        ? nowMs + body.expires_in * 1000
        : nowMs + 50 * 60_000;

  const user = body.user as Record<string, unknown> | undefined;
  const userId = typeof user?.id === "string" ? user.id : "";
  const githubLogin = extractGithubLogin(user);
  if (!userId || !githubLogin) {
    throw new Error("Supabase user response is missing id or GitHub username.");
  }

  return { accessToken, refreshToken, expiresAt, userId, githubLogin };
}

async function handleAuthorize(request: Request, env: OAuthEnv): Promise<Response> {
  let oauthReqInfo: AuthRequest;
  try {
    oauthReqInfo = await env.OAUTH_PROVIDER.parseAuthRequest(request);
  } catch (caught) {
    return errorResponse(caught);
  }
  if (!oauthReqInfo.clientId) return textResponse("Invalid authorization request.", 400);

  const state = randomHex(32);
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  await env.OAUTH_KV.put(stateKey(state), JSON.stringify({ oauthReqInfo, codeVerifier }), {
    expirationTtl: STATE_TTL_SECONDS,
  });

  const callbackUrl = new URL("/callback", request.url);
  callbackUrl.searchParams.set("state", state);

  const redirect = new URL("/auth/v1/authorize", env.SUPABASE_URL);
  redirect.searchParams.set("provider", "github");
  redirect.searchParams.set("redirect_to", callbackUrl.href);
  redirect.searchParams.set("code_challenge", codeChallenge);
  redirect.searchParams.set("code_challenge_method", "s256");

  return new Response(null, {
    status: 302,
    headers: { location: redirect.href, "set-cookie": sessionCookie(state) },
  });
}

async function handleCallback(request: Request, env: OAuthEnv, url: URL): Promise<Response> {
  const error = url.searchParams.get("error");
  if (error) {
    const desc = url.searchParams.get("error_description");
    return textResponse(
      `Authorization failed: ${desc ? `${error} (${desc})` : error}.`,
      400,
    );
  }

  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const cookieState = parseCookies(request.headers.get("cookie")).get(STATE_COOKIE);

  if (!state || !code) return textResponse("Missing state or code.", 400);
  if (!cookieState || cookieState !== state) {
    return textResponse("OAuth state does not match this session.", 400);
  }

  const stored = await env.OAUTH_KV.get<StoredState>(stateKey(state), "json");
  await env.OAUTH_KV.delete(stateKey(state));
  if (!stored?.oauthReqInfo?.clientId || !stored.codeVerifier) {
    return textResponse("OAuth state is missing or expired.", 400);
  }

  try {
    const session = await exchangeSupabasePkceCode(env, code, stored.codeVerifier);
    if (session.githubLogin.toLowerCase() !== env.ALLOWED_GITHUB_LOGIN.trim().toLowerCase()) {
      return textResponse("This GitHub account is not allowed to use this server.", 403);
    }

    const props: ForgeMcpProps = {
      login: session.githubLogin,
      userId: session.userId,
      supabaseAccessToken: session.accessToken,
      supabaseRefreshToken: session.refreshToken,
      supabaseExpiresAt: session.expiresAt,
    };

    const { redirectTo } = await env.OAUTH_PROVIDER.completeAuthorization({
      request: stored.oauthReqInfo,
      userId: session.userId,
      scope: stored.oauthReqInfo.scope ?? [],
      metadata: { label: session.githubLogin },
      props,
    });

    return new Response(null, {
      status: 302,
      headers: { location: redirectTo, "set-cookie": clearSessionCookie() },
    });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Unexpected error.";
    return textResponse(message, 500);
  }
}

export default {
  async fetch(request: Request, env: OAuthEnv): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/authorize") {
      return handleAuthorize(request, env);
    }
    if (request.method === "GET" && url.pathname === "/callback") {
      return handleCallback(request, env, url);
    }
    return new Response("Not found", { status: 404 });
  },
};
