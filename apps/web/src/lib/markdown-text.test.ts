import { describe, expect, it } from "vitest";

import { markdownToPlainText } from "./markdown-text";

describe("markdownToPlainText", () => {
  it("removes headings, lists, checkboxes, quotes, and fences", () => {
    const markdown =
      "## Context\n\nIt **fails** in [prod](https://example.com).\n\n- [ ] Add a test\n1. Ship\n\n> Note\n\n```ts\nrun();\n```";

    expect(markdownToPlainText(markdown)).toBe(
      "Context: It fails in prod. Add a test Ship Note run();",
    );
  });

  it("keeps plain text and symbols that are not Markdown", () => {
    expect(markdownToPlainText("Fix #42 - use snake_case_name")).toBe(
      "Fix #42 - use snake_case_name",
    );
  });
});
