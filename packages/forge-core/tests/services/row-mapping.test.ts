import { describe, expect, it } from "vitest";
import { mapRowToTicket } from "../../src/dev-board-service.js";
import { mapRowToProject } from "../../src/projects-service.js";

describe("Supabase row mapping", () => {
  it("maps project snake_case fields to stable CLI fields", () => {
    expect(
      mapRowToProject({
        id: "project-1",
        name: "Forge",
        description: "Developer tools",
        created_at: "2026-07-20T00:00:00.000Z",
      }),
    ).toEqual({
      id: "project-1",
      name: "Forge",
      description: "Developer tools",
      shareToken: null,
      sharedAt: null,
      createdAt: "2026-07-20T00:00:00.000Z",
    });
  });

  it("maps and validates ticket RPC output", () => {
    const row = {
      id: "ticket-1",
      project_id: "project-1",
      title: "Migrate CLI",
      description: "Use Supabase",
      column_id: "in_progress",
      position: 0,
      priority: "high",
      created_at: "2026-07-20T00:00:00.000Z",
      timer_started_at: "2026-07-20T00:01:00.000Z",
      total_elapsed_ms: 1000,
      is_paused: false,
      last_moved_at: "2026-07-20T00:01:00.000Z",
      branch: "spec-17-agent-ticket-loop",
      pr_url: "https://github.com/acme/forge/pull/17",
      responsible_name: "Ada Lovelace",
      start_date: "2026-09-28T09:00:00.000Z",
      due_date: null,
      complexity: "medium",
    };

    expect(mapRowToTicket(row)).toMatchObject({
      id: "ticket-1",
      projectId: "project-1",
      column: "in_progress",
      priority: "high",
      totalElapsedMs: 1000,
      branch: "spec-17-agent-ticket-loop",
      prUrl: "https://github.com/acme/forge/pull/17",
      responsibleName: "Ada Lovelace",
      startDate: "2026-09-28T09:00:00.000Z",
      dueDate: null,
      complexity: "medium",
    });
    expect(() => mapRowToTicket({ ...row, complexity: "extreme" })).toThrow();
    expect(() => mapRowToTicket({ ...row, position: "0" })).toThrow(/position must be a number/);
  });
});
