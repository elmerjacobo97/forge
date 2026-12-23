import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createServerClient = vi.hoisted(() => vi.fn());
const getClaims = vi.hoisted(() => vi.fn());

vi.mock("@supabase/ssr", () => ({ createServerClient }));

import { proxy } from "./proxy";

const claims = { sub: "user-1", email: "dev@example.com" };

type Cookie = { name: string; value: string; options?: Record<string, unknown> };
type Cookies = { setAll: (cookiesToSet: Cookie[], headers?: Record<string, string>) => void };

function clientWithCookies(onCreate?: (cookies: Cookies) => void) {
  return (_url: string, _key: string, options: { cookies: Cookies }) => {
    onCreate?.(options.cookies);
    return { auth: { getClaims } };
  };
}

describe("proxy", () => {
  beforeEach(() => {
    createServerClient.mockReset();
    getClaims.mockReset();
    createServerClient.mockImplementation(clientWithCookies());
    getClaims.mockResolvedValue({ data: { claims }, error: null });
  });

  it("redirects unauthenticated requests for protected routes", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    const response = await proxy(new NextRequest("http://localhost/dev-board/project-1"));

    expect(response.headers.get("location")).toBe(
      "http://localhost/login?redirect=%2Fdev-board%2Fproject-1",
    );
  });

  it.each(["/resources", "/bookmarks", "/notes", "/docs", "/today", "/work-log", "/posts"])(
    "protects retained routes: %s",
    async (pathname) => {
      getClaims.mockResolvedValue({ data: null, error: null });
      const response = await proxy(new NextRequest(`http://localhost${pathname}`));

      expect(response.headers.get("location")).toBe(
        `http://localhost/login?redirect=${encodeURIComponent(pathname)}`,
      );
    },
  );

  it.each(["/robots.txt", "/sitemap.xml", "/opengraph-image", "/missing-page", "/s/abc123"])(
    "allows public and unknown paths: %s",
    async (pathname) => {
      getClaims.mockResolvedValue({ data: null, error: null });
      const response = await proxy(new NextRequest(`http://localhost${pathname}`));

      expect(response.headers.get("location")).toBeNull();
      expect(getClaims).toHaveBeenCalledOnce();
    },
  );

  it("sends signed-in and signed-out root requests to their destination", async () => {
    const signedIn = await proxy(new NextRequest("http://localhost/"));
    expect(signedIn.headers.get("location")).toBe("http://localhost/today");

    getClaims.mockResolvedValue({ data: null, error: null });
    const signedOut = await proxy(new NextRequest("http://localhost/"));
    expect(signedOut.headers.get("location")).toBe("http://localhost/login");
  });

  it("forwards refreshed request cookies to the current request", async () => {
    createServerClient.mockImplementationOnce(
      clientWithCookies((cookies) => {
        cookies.setAll([
          { name: "sb-project-auth-token", value: "fresh-token", options: { path: "/" } },
        ]);
      }),
    );

    const request = new NextRequest("http://localhost/dev-board", {
      headers: { cookie: "sb-project-auth-token=old-token" },
    });
    const response = await proxy(request);

    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      "sb-project-auth-token=fresh-token",
    );
    expect(response.headers.getSetCookie()).toEqual(
      expect.arrayContaining([expect.stringContaining("sb-project-auth-token=fresh-token")]),
    );
  });

  it("replays cleared session cookies on the response", async () => {
    createServerClient.mockImplementationOnce(
      clientWithCookies((cookies) => {
        cookies.setAll([
          { name: "sb-project-auth-token", value: "", options: { maxAge: 0, path: "/" } },
        ]);
      }),
    );

    const request = new NextRequest("http://localhost/dev-board", {
      headers: { cookie: "sb-project-auth-token=stale" },
    });
    const response = await proxy(request);

    expect(response.headers.getSetCookie()).toEqual(
      expect.arrayContaining([expect.stringMatching(/sb-project-auth-token=.*Max-Age=0/)]),
    );
  });
});
