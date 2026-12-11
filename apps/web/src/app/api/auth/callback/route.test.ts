import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const exchangeCodeForSession = vi.hoisted(() => vi.fn());
const signOut = vi.hoisted(() => vi.fn());
const createSupabaseServerClient = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient }));

import { GET } from "./route";

function callbackRequest(query = "?code=oauth-code", cookies = "") {
  const headers = cookies ? { cookie: cookies } : undefined;
  return new NextRequest(`http://localhost:3000/api/auth/callback${query}`, { headers });
}

const verifiedUser = {
  id: "user-1",
  email: "dev@example.com",
  email_confirmed_at: "2026-07-20T15:44:02.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  createSupabaseServerClient.mockResolvedValue({
    auth: { exchangeCodeForSession, signOut },
  });
  exchangeCodeForSession.mockResolvedValue({ data: { user: verifiedUser }, error: null });
  signOut.mockResolvedValue({ error: null });
});

describe("OAuth callback", () => {
  it("exchanges the code and returns to the validated destination", async () => {
    const request = callbackRequest(
      "?code=oauth-code",
      "forge_oauth_redirect=%2Fwork%3Ftab%3Dopen",
    );

    const response = await GET(request);

    expect(exchangeCodeForSession).toHaveBeenCalledWith("oauth-code");
    expect(response.headers.get("location")).toBe("http://localhost:3000/work?tab=open");
    expect(response.headers.get("set-cookie")).toContain("forge_oauth_redirect=");
  });

  it("falls back to the board when the redirect cookie is external", async () => {
    const request = callbackRequest("?code=oauth-code", "forge_oauth_redirect=%2F%2Fevil.example");

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("http://localhost:3000/dev-board");
  });

  it("returns to login without exchanging when the code is missing", async () => {
    const response = await GET(callbackRequest(""));

    expect(response.headers.get("location")).toBe("http://localhost:3000/login?error=oauth_failed");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("rejects OAuth errors", async () => {
    const response = await GET(callbackRequest("?error=access_denied"));

    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?error=github_cancelled",
    );
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("rejects missing or unverified email addresses and clears the session", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({
      data: { user: { ...verifiedUser, email: "  " } },
      error: null,
    });
    const missingEmail = await GET(callbackRequest());
    expect(missingEmail.headers.get("location")).toBe(
      "http://localhost:3000/login?error=github_email_unverified",
    );

    exchangeCodeForSession.mockResolvedValueOnce({
      data: { user: { ...verifiedUser, email_confirmed_at: null } },
      error: null,
    });
    const unverifiedEmail = await GET(callbackRequest());
    expect(unverifiedEmail.headers.get("location")).toBe(
      "http://localhost:3000/login?error=github_email_unverified",
    );
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("clears the temporary cookie when the code exchange throws", async () => {
    exchangeCodeForSession.mockRejectedValueOnce(new Error("network failure"));

    const response = await GET(callbackRequest());

    expect(response.headers.get("location")).toBe("http://localhost:3000/login?error=oauth_failed");
    expect(response.headers.get("set-cookie")).toContain("forge_oauth_redirect=");
  });

  it("returns a clear failure when the code exchange fails", async () => {
    exchangeCodeForSession.mockResolvedValue({ data: null, error: new Error("provider detail") });

    const response = await GET(callbackRequest());

    expect(response.headers.get("location")).toBe("http://localhost:3000/login?error=oauth_failed");
    expect(response.headers.get("set-cookie")).toContain("forge_oauth_redirect=");
  });
});
