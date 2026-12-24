import { describe, expect, it } from "vitest";

import type { DocSummary } from "../types";
import { groupDocs } from "./doc-groups";

function makeDoc(title: string, projectId: string | null): DocSummary {
  return {
    id: title,
    title,
    tags: [],
    projectId,
    kind: "note",
    status: null,
    shareToken: null,
    sharedAt: null,
    commentsEnabled: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
  };
}

const projects = [
  { id: "p-web", name: "Web" },
  { id: "p-api", name: "Api" },
];

describe("groupDocs", () => {
  it("lists Personal first and then the projects by name", () => {
    const groups = groupDocs(
      [makeDoc("a", "p-web"), makeDoc("b", "p-api"), makeDoc("c", null)],
      projects,
    );
    expect(groups.map((group) => group.label)).toEqual(["Personal", "Api", "Web"]);
  });

  it("sorts titles by the number inside them", () => {
    const [group] = groupDocs(
      [
        makeDoc("S1-11 Users", "p-web"),
        makeDoc("S2-1 Fees", "p-web"),
        makeDoc("S1-2 Login", "p-web"),
      ],
      projects,
    );
    expect(group.docs.map((doc) => doc.title)).toEqual(["S1-2 Login", "S1-11 Users", "S2-1 Fees"]);
  });
});
