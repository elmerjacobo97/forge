import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

import NotesRedirectPage from "./page";

beforeEach(() => {
  mocks.redirect.mockClear();
});

describe("NotesRedirectPage", () => {
  it("redirects /notes to /docs when there are no query params", async () => {
    await expect(
      NotesRedirectPage({ searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_REDIRECT:/docs");
    expect(mocks.redirect).toHaveBeenCalledWith("/docs");
  });

  it("preserves query params when redirecting /notes to /docs", async () => {
    await expect(
      NotesRedirectPage({
        searchParams: Promise.resolve({
          q: "auth",
          tag: "spec",
          kind: "spec",
          project: "92acfbba-6bc4-456a-96eb-965ce5b090fd",
        }),
      }),
    ).rejects.toThrow(
      "NEXT_REDIRECT:/docs?q=auth&tag=spec&kind=spec&project=92acfbba-6bc4-456a-96eb-965ce5b090fd",
    );
  });
});
