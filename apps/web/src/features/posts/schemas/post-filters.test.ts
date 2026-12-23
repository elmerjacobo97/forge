import { describe, expect, it } from "vitest";

import { buildPostsQuery, parsePostFilters } from "./post-filters";

const MONTH = "2026-12";

describe("post filters", () => {
  it("falls back to the defaults for missing or invalid values", () => {
    const defaults = parsePostFilters({}, MONTH);
    expect(defaults).toEqual({
      view: "calendar",
      month: MONTH,
      account: "all",
      status: "all",
      q: "",
      published: 20,
    });
    expect(
      parsePostFilters(
        { view: "x", month: "2026-99", account: "", status: "done", published: "-4" },
        MONTH,
      ),
    ).toEqual(defaults);
    expect(buildPostsQuery(defaults, MONTH)).toBe("");
  });

  it("survives the trip through the URL", () => {
    const filters = {
      view: "board",
      month: "2027-01",
      account: "@dev",
      status: "idea",
      q: "git & css",
      published: 40,
    } as const;
    const params = Object.fromEntries(new URLSearchParams(buildPostsQuery(filters, MONTH)));
    expect(parsePostFilters(params, MONTH)).toEqual(filters);
  });
});
