// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  getSharedDoc: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
}));

vi.mock("@/features/notes/services/shared-doc-service", () => ({
  sharedDocService: {
    getSharedDoc: mocks.getSharedDoc,
  },
}));

vi.mock("@/features/notes/components/doc-public-comment-form", () => ({
  DocPublicCommentForm: ({ token }: { token: string }) => (
    <div data-testid="public-comment-form">{token}</div>
  ),
}));

import type { SharedDoc } from "@forge/core";
import SharedDocPage from "./page";

const validToken = "a".repeat(48);

const sampleSharedDoc: SharedDoc = {
  id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
  title: "Spec 34 — Docs & Specs",
  content: "# Overview\n\nPublic review content.\n\n## Data Model\n\nDetails.",
  kind: "spec",
  status: "in_review",
  tags: ["spec", "docs"],
  projectName: "Client Portal",
  updatedAt: "2026-12-17T12:00:00.000Z",
  commentsEnabled: true,
  comments: [
    {
      id: "c1",
      authorName: "Client Reviewer",
      body: "Looks great overall.",
      sectionId: null,
      sectionTitle: null,
      resolvedAt: "2026-12-17T13:00:00.000Z",
      createdAt: "2026-12-17T12:30:00.000Z",
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SharedDocPage (/s/[token])", () => {
  it("calls notFound for malformed tokens without querying Supabase", async () => {
    await expect(
      SharedDocPage({ params: Promise.resolve({ token: "bad-token" }) }),
    ).rejects.toThrow("NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledOnce();
    expect(mocks.getSharedDoc).not.toHaveBeenCalled();
  });

  it("calls notFound when the share token is revoked or missing", async () => {
    mocks.getSharedDoc.mockResolvedValue(null);

    await expect(
      SharedDocPage({ params: Promise.resolve({ token: validToken }) }),
    ).rejects.toThrow("NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledOnce();
  });

  it("renders read-only doc with TOC, badges, comments and public comment form", async () => {
    mocks.getSharedDoc.mockResolvedValue(sampleSharedDoc);

    const element = await SharedDocPage({
      params: Promise.resolve({ token: validToken }),
    });
    render(element);

    expect(screen.getByRole("heading", { level: 1, name: sampleSharedDoc.title })).toBeTruthy();
    expect(screen.getByText("Spec")).toBeTruthy();
    expect(screen.getByText("In review")).toBeTruthy();
    expect(screen.getByText("Client Portal")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Table of contents" })).toBeTruthy();
    expect(screen.getByText("Client Reviewer")).toBeTruthy();
    expect(screen.getByText("Resolved")).toBeTruthy();
    expect(screen.getByTestId("public-comment-form").textContent).toBe(validToken);
  });

  it("puts a comment button on each section and labels section comments", async () => {
    mocks.getSharedDoc.mockResolvedValue({
      ...sampleSharedDoc,
      comments: [
        {
          ...sampleSharedDoc.comments[0],
          sectionId: "data-model",
          sectionTitle: "Data Model",
          resolvedAt: null,
        },
      ],
    });
    render(await SharedDocPage({ params: Promise.resolve({ token: validToken }) }));

    expect(screen.getByRole("button", { name: "Comment on Overview" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Comment on Data Model, 1 open" }));

    const dialog = await screen.findByRole("dialog", { name: "Data Model" });
    expect(within(dialog).getByText("Looks great overall.")).toBeTruthy();
    expect(document.getElementById("data-model")?.textContent).toBe("Data Model");
  });

  it("hides every comment and form when comments are off", async () => {
    mocks.getSharedDoc.mockResolvedValue({
      ...sampleSharedDoc,
      commentsEnabled: false,
      comments: [],
    });
    render(await SharedDocPage({ params: Promise.resolve({ token: validToken }) }));

    expect(screen.queryByRole("button", { name: /Comment on/ })).toBeNull();
    expect(screen.queryByTestId("public-comment-form")).toBeNull();
    expect(screen.queryByRole("region", { name: "Comments" })).toBeNull();
  });

  it("escapes raw HTML/XSS in markdown content and comments", async () => {
    mocks.getSharedDoc.mockResolvedValue({
      ...sampleSharedDoc,
      content: '# Safe\n\n<script>window.__xss = 1</script><img src="x" onerror="alert(1)" />',
      comments: [
        {
          id: "c-xss",
          authorName: "<b>Attacker</b>",
          body: '<script>alert("xss")</script>',
          sectionId: null,
          sectionTitle: null,
          resolvedAt: null,
          createdAt: "2026-12-17T12:30:00.000Z",
        },
      ],
    });

    const element = await SharedDocPage({
      params: Promise.resolve({ token: validToken }),
    });
    const { container } = render(element);

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText('<script>alert("xss")</script>')).toBeTruthy();
    expect(screen.getByText("<b>Attacker</b>")).toBeTruthy();
  });
});
