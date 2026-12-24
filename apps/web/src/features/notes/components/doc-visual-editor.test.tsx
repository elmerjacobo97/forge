// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DocVisualEditor } from "./doc-visual-editor";

afterEach(cleanup);

describe("DocVisualEditor", () => {
  it("shows the document without reporting a change", async () => {
    const onChange = vi.fn();
    render(
      <DocVisualEditor
        content={"# Plan\n\n* one"}
        onChange={onChange}
      />,
    );

    expect(await screen.findByRole("heading", { name: "Plan", level: 1 })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Document content" })).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows the new text when another copy of the document is loaded", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <DocVisualEditor
        content="Old text"
        onChange={onChange}
      />,
    );
    await screen.findByText("Old text");

    rerender(
      <DocVisualEditor
        content="New text"
        onChange={onChange}
      />,
    );
    await waitFor(() => expect(screen.queryByText("Old text")).toBeNull());
    expect(screen.getByText("New text")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });
});
