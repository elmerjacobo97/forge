import { describe, expect, it } from "vitest";
import {
  docForgeUrl,
  docShareUrl,
  postForgeUrl,
  postPath,
  projectForgeUrl,
  projectShareUrl,
  resourceForgeUrl,
  ticketForgeUrl,
  workLogForgeUrl,
} from "../../src/forge-links.js";

describe("forge-links", () => {
  it("builds direct URLs for projects, tickets, resources, docs, and work logs", () => {
    expect(projectForgeUrl({ id: "p1" })).toBe("https://forge.elmerjacobo.dev/dev-board/p1");
    expect(ticketForgeUrl({ projectId: "p1" })).toBe(
      "https://forge.elmerjacobo.dev/dev-board/p1",
    );
    expect(resourceForgeUrl({ title: "React docs" })).toBe(
      "https://forge.elmerjacobo.dev/resources?q=React%20docs",
    );
    expect(docForgeUrl({ id: "205a5d0b-2e5a-45bd-9836-5ae0d7b8c6eb" })).toBe(
      "https://forge.elmerjacobo.dev/docs?doc=205a5d0b-2e5a-45bd-9836-5ae0d7b8c6eb",
    );
    expect(workLogForgeUrl({ occurredAt: "2026-12-18T18:00:00.000Z" })).toBe(
      "https://forge.elmerjacobo.dev/work-log?week=2026-12-18",
    );
    expect(workLogForgeUrl({ occurredAt: "invalid" })).toBe(
      "https://forge.elmerjacobo.dev/work-log",
    );
  });

  it("opens a post over its month, or over the board when it has no date", () => {
    expect(postForgeUrl({ id: "p-1", scheduledOn: "2027-01-17" })).toBe(
      "https://forge.elmerjacobo.dev/posts?month=2027-01&post=p-1",
    );
    expect(postPath({ id: "p-1", scheduledOn: null })).toBe("/posts?view=board&post=p-1");
  });

  it("builds a full public shareUrl only when sharedAt and shareToken are present", () => {
    expect(docShareUrl({ shareToken: "abc123", sharedAt: "2026-12-18T18:00:00.000Z" })).toBe(
      "https://forge.elmerjacobo.dev/s/abc123",
    );
    expect(docShareUrl({ shareToken: "abc123", sharedAt: null })).toBeNull();
    expect(
      projectShareUrl({ shareToken: "abc123", sharedAt: "2026-12-18T18:00:00.000Z" }),
    ).toBe("https://forge.elmerjacobo.dev/s/p/abc123");
    expect(projectShareUrl({ shareToken: "abc123", sharedAt: null })).toBeNull();
    expect(docShareUrl({ shareToken: null, sharedAt: "2026-12-18T18:00:00.000Z" })).toBeNull();
  });
});
