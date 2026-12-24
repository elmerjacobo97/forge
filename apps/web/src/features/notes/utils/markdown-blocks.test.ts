import { describe, expect, it } from "vitest";

import { hasSameMeaning, splitMarkdown } from "./markdown-blocks";

function join(content: string): string {
  const { leading, blocks } = splitMarkdown(content);
  return leading + blocks.map((block) => block.source + block.gapAfter).join("");
}

describe("splitMarkdown", () => {
  it.each([
    "",
    "\n\n",
    "\n# Title\ntext right after\n\n\n- a\n- b\n",
    "| a |\n|---|\n| b |\n\n```ts\n\n# not a title\n```\n",
  ])("gives back the same text when its parts are joined: %j", (content) => {
    expect(join(content)).toBe(content);
  });

  it("marks blocks that need another part of the document", () => {
    const { blocks } = splitMarkdown("See [the guide][g].\n\nPlain.\n\n[g]: https://example.com");
    expect(blocks.map((block) => block.dependsOnOtherBlocks)).toEqual([true, false, true]);
  });

  it.each([
    ["```ts\ncode\n```", false],
    ["```ts\ncode", true],
    ["```", true],
    ["~~~\ncode\n~~~~", false],
    ["    indented code", false],
  ])("detects a code block without its end: %j", (content, expected) => {
    expect(splitMarkdown(content).blocks[0]?.isUnclosedCode).toBe(expected);
  });
});

describe("hasSameMeaning", () => {
  it("ignores the way the Markdown is written", () => {
    expect(hasSameMeaning("* a\n* __b__", "- a\n- **b**")).toBe(true);
    expect(hasSameMeaning("user_id", "user\\_id")).toBe(true);
  });

  it("notices lost content", () => {
    expect(hasSameMeaning("<b>a</b>", "a")).toBe(false);
    expect(hasSameMeaning("- [x] a", "- [ ] a")).toBe(false);
  });
});
