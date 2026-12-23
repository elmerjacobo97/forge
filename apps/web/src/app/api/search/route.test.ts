import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn(), search: vi.fn() }));
vi.mock("@/features/auth/server", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/features/search/services/search-service", () => ({
  searchService: { search: mocks.search },
}));

import { GET } from "./route";

function search(query: string) {
  return GET(new Request(`http://localhost/api/search?q=${encodeURIComponent(query)}`));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ id: "user-1" });
});

describe("GET /api/search", () => {
  it("returns 401 without a session", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    expect((await search("spec")).status).toBe(401);
    expect(mocks.search).not.toHaveBeenCalled();
  });

  it("returns 400 when the query is too short or too long", async () => {
    expect((await search(" a ")).status).toBe(400);
    expect((await search("a".repeat(101))).status).toBe(400);
    expect(mocks.search).not.toHaveBeenCalled();
  });

  it("searches with the trimmed query", async () => {
    const results = { docs: [], tickets: [] };
    mocks.search.mockResolvedValue(results);

    const response = await search(" spec 09 ");

    expect(mocks.search).toHaveBeenCalledWith("spec 09");
    expect(await response.json()).toEqual(results);
  });

  it("hides the cause when the search fails", async () => {
    mocks.search.mockRejectedValue(new Error("db password leaked"));

    const response = await search("spec");

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to search." });
  });
});
