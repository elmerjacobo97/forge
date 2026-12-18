import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchTicketPage = vi.hoisted(() => vi.fn());
vi.mock("./dev-board-service", () => ({
  devBoardService: { fetchTicketPage },
}));

const from = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn().mockResolvedValue({ from }),
}));

import { devBoardAnalyticsService } from "./dev-board-analytics-service";

function makeQuery(data: unknown[]) {
  const response = { data, error: null };
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    not: vi.fn(),
    gt: vi.fn(),
    gte: vi.fn(),
    lte: vi.fn(),
    order: vi.fn(),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(response).then(resolve),
  };
  for (const key of ["select", "eq", "in", "not", "gt", "gte", "lte", "order"] as const) {
    query[key].mockReturnValue(query);
  }
  return query;
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchTicketPage.mockResolvedValue({ tickets: [], nextCursor: null });
});

describe("devBoardAnalyticsService.fetchAnalytics", () => {
  it("loads project work logs with positive duration in range even when the project has no tickets", async () => {
    const workLogsQuery = makeQuery([
      {
        id: "wl-1",
        kind: "meeting",
        duration_minutes: 30,
        occurred_at: "2026-12-16T15:00:00.000Z",
        summary: "Project sync",
      },
    ]);
    from.mockImplementation((table: string) => {
      if (table === "work_logs") return workLogsQuery;
      return makeQuery([]);
    });

    const result = await devBoardAnalyticsService.fetchAnalytics("project-1", {
      from: "2026-12-14T00:00:00.000Z",
      to: "2026-12-20T23:59:59.999Z",
    });

    expect(workLogsQuery.eq).toHaveBeenCalledWith("project_id", "project-1");
    expect(workLogsQuery.gt).toHaveBeenCalledWith("duration_minutes", 0);
    expect(result.workLogs).toEqual([
      {
        id: "wl-1",
        kind: "meeting",
        durationMinutes: 30,
        occurredAt: "2026-12-16T15:00:00.000Z",
        summary: "Project sync",
      },
    ]);
  });
});
