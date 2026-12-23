// @vitest-environment jsdom

import { expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/dev-board/project-1/docs" }));

import { ProjectHeader } from "./project-header";

it("links to every project section and marks the current one", () => {
  render(
    <ProjectHeader
      project={{ id: "project-1", name: "Forge" }}
      description="Specs"
    />,
  );

  const sections = within(screen.getByRole("navigation", { name: "Project sections" }));
  expect(sections.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/dev-board/project-1",
    "/dev-board/project-1/docs",
    "/dev-board/project-1/analytics",
  ]);
  expect(sections.getByRole("link", { current: "page" }).textContent).toBe("Docs");
});
