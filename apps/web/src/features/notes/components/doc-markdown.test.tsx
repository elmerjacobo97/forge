// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DocMarkdown } from "./doc-markdown";

afterEach(cleanup);

const fence = (language: string, code: string) => `\`\`\`${language}\n${code}\n\`\`\``;

describe("DocMarkdown", () => {
  it("draws a Mermaid block and can expand it", async () => {
    const { container } = render(
      <DocMarkdown content={fence("mermaid", 'flowchart TD\n  a["Inicio"] --> b["Fin"]')} />,
    );

    await waitFor(() => expect(container.querySelector("svg.mermaid")).not.toBeNull());
    expect(container.querySelector("svg.mermaid")?.textContent).toContain("Inicio");
    expect(screen.getByRole("button", { name: "Expand diagram" })).toBeTruthy();
  });

  it("shows the text and the reason when a diagram has an error", async () => {
    const { container } = render(<DocMarkdown content={fence("mermaid", "flowchart TD\n  a[")} />);

    expect(await screen.findByText("This diagram has an error.")).toBeTruthy();
    expect(container.textContent).toContain("flowchart TD");
    expect(container.querySelector("svg.mermaid")).toBeNull();
  });

  it("does not let a diagram run scripts", async () => {
    const { container } = render(
      <DocMarkdown
        content={fence(
          "mermaid",
          'flowchart TD\n  a["<img src=x onerror=alert(1)>"] --> b\n  click b "javascript:alert(1)"',
        )}
      />,
    );

    await waitFor(() => expect(container.querySelector("svg.mermaid")).not.toBeNull());
    expect(container.querySelector("img, script, foreignObject")).toBeNull();
    expect(container.innerHTML).not.toContain('href="javascript:');
  });

  it("keeps other code blocks as code", () => {
    const { container } = render(<DocMarkdown content={fence("ts", "const a = 1;")} />);
    expect(container.querySelector("pre code.language-ts")?.textContent).toContain("const a = 1;");
  });
});
