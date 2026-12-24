// @vitest-environment jsdom

import { expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/dev-board/project-1/docs" }));

import { ProjectHeader } from "./project-header";

it("links back to projects and to every section, and marks the current one", () => {
  render(
    <ProjectHeader
      project={{ id: "project-1", name: "Forge" }}
      description="Specs"
    />,
  );

  expect(screen.getByRole("link", { name: "Back to projects" }).getAttribute("href")).toBe(
    "/dev-board",
  );

  const sections = within(screen.getByRole("navigation", { name: "Project sections" }));
  expect(sections.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/dev-board/project-1",
    "/dev-board/project-1/docs",
    "/dev-board/project-1/analytics",
  ]);
  expect(sections.getByRole("link", { current: "page" }).textContent).toBe("Docs");
});
