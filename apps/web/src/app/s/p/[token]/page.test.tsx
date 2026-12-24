// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { SharedDoc, SharedProject } from "@forge/core";

const mocks = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  getSharedDoc: vi.fn(),
  getSharedProject: vi.fn(),
}));

vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/features/notes/services/shared-doc-service", () => ({
  sharedDocService: {
    getSharedDoc: mocks.getSharedDoc,
    getSharedProject: mocks.getSharedProject,
  },
}));
vi.mock("@/features/notes/components/doc-public-comment-form", () => ({
  DocPublicCommentForm: ({ token }: { token: string }) => (
    <div data-testid="public-comment-form">{token}</div>
  ),
}));

import SharedProjectDocPage from "./[docToken]/page";
import SharedProjectPage from "./page";

const projectToken = "a".repeat(48);
const docTokens = ["1", "2", "3"].map((digit) => digit.repeat(48));

const project: SharedProject = {
  name: "Events",
  docs: docTokens.map((shareToken, index) => ({
    shareToken,
    title: `Doc ${index + 1}`,
    kind: "spec",
    status: "in_review",
    updatedAt: "2026-12-17T12:00:00.000Z",
  })),
};

const doc: SharedDoc = {
  id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
  title: "Doc 2",
  content: "Body.",
  kind: "spec",
  status: "in_review",
  tags: [],
  projectName: "Events",
  updatedAt: "2026-12-17T12:00:00.000Z",
  commentsEnabled: true,
  comments: [],
};

function openDoc(docToken: string) {
  return SharedProjectDocPage({ params: Promise.resolve({ token: projectToken, docToken }) });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSharedProject.mockResolvedValue(project);
  mocks.getSharedDoc.mockResolvedValue(doc);
});

describe("shared project pages (/s/p/[token])", () => {
  it("lists every shared doc with its link", async () => {
    render(await SharedProjectPage({ params: Promise.resolve({ token: projectToken }) }));

    expect(screen.getByRole("heading", { level: 1, name: "Events" })).toBeTruthy();
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(docTokens.map((token) => `/s/p/${projectToken}/${token}`));
  });

  it("hides malformed and disabled project links", async () => {
    await expect(SharedProjectPage({ params: Promise.resolve({ token: "bad" }) })).rejects.toThrow(
      "NOT_FOUND",
    );
    expect(mocks.getSharedProject).not.toHaveBeenCalled();

    mocks.getSharedProject.mockResolvedValue(null);
    await expect(
      SharedProjectPage({ params: Promise.resolve({ token: projectToken }) }),
    ).rejects.toThrow("NOT_FOUND");
  });

  it("opens a doc with links to the project, the previous doc, and the next doc", async () => {
    render(await openDoc(docTokens[1]));

    expect(screen.getByRole("link", { name: "Events" }).getAttribute("href")).toBe(
      `/s/p/${projectToken}`,
    );
    expect(screen.getByRole("link", { name: /Previous.*Doc 1/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Next.*Doc 3/ })).toBeTruthy();
    expect(screen.getByTestId("public-comment-form").textContent).toBe(docTokens[1]);
  });

  it("hides a doc that is not part of the project or whose project link is off", async () => {
    await expect(openDoc("9".repeat(48))).rejects.toThrow("NOT_FOUND");

    mocks.getSharedProject.mockResolvedValue(null);
    await expect(openDoc(docTokens[1])).rejects.toThrow("NOT_FOUND");
  });
});
