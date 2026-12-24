// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { openVisualDocument, RAW_BLOCK_NAME } from "./visual-document";
import { createDocumentExtensions } from "./visual-extensions";

const DOCUMENT = `# Title with \`code\`
Text right after the title.

* star list
* second with **\`bold code\`**

1. one
   - nested
2. two

- [x] done
- [ ] open

| a | b |
|:--|--:|
| \`x \\| y\` | line<br>two |

> quote

\`\`\`mermaid
flowchart LR
  A --> B
\`\`\`

---

<details><summary>More</summary>hidden</details>

See [the guide][g] and a note[^1].

[g]: https://example.com
[^1]: The note.
`;

let editor: Editor;

function open(content: string) {
  if (!editor.markdown) throw new Error("The Markdown extension is missing.");
  const document = openVisualDocument(content, editor.schema, editor.markdown);
  editor.chain().setMeta("addToHistory", false).setContent(document.node.toJSON()).run();
  return { ...document, save: () => document.toMarkdown(editor.state.doc) };
}

function positionAfter(text: string): number {
  let position = -1;
  editor.state.doc.descendants((node, start) => {
    const index = node.text?.indexOf(text) ?? -1;
    if (position < 0 && index >= 0) position = start + index + text.length;
  });
  return position;
}

beforeEach(() => {
  editor = new Editor({ extensions: createDocumentExtensions() });
});

afterEach(() => editor.destroy());

describe("openVisualDocument", () => {
  it.each(["", "\n\n", DOCUMENT, "```ts\nconst a = 1;\n```", "- a\n\n* b\n"])(
    "does not change a document that nobody edited (%#)",
    (content) => {
      expect(open(content).save()).toBe(content);
    },
  );

  it("changes only the edited block", () => {
    const { save } = open(DOCUMENT);
    editor.commands.insertContentAt(positionAfter("right after the title"), " and more");
    expect(save()).toBe(
      DOCUMENT.replace("\nText right after the title.", "\n\nText right after the title and more."),
    );
  });

  it("gives back the original text when the edit is undone", () => {
    const { save } = open(DOCUMENT);
    editor.commands.insertContentAt(positionAfter("star list"), "!");
    expect(save()).not.toBe(DOCUMENT);
    editor.commands.undo();
    expect(save()).toBe(DOCUMENT);
  });

  it("protects what the editor cannot show, and nothing else", () => {
    const { node } = open(DOCUMENT);
    const rawSources = node.children
      .filter((child) => child.type.name === RAW_BLOCK_NAME)
      .map((child) => String(child.attrs.source));
    expect(rawSources).toEqual([
      "<details><summary>More</summary>hidden</details>",
      "See [the guide][g] and a note[^1].",
      "[g]: https://example.com",
      "[^1]: The note.",
    ]);
  });

  it("keeps a new block out of a code block that was never closed", () => {
    const { save } = open("```ts\nconst a = 1;");
    editor.commands.insertContentAt(editor.state.doc.content.size, {
      type: "paragraph",
      content: [{ type: "text", text: "After" }],
    });
    expect(save()).toBe("```ts\nconst a = 1;\n```\n\nAfter");
  });

  it("removes a deleted block without touching its neighbors", () => {
    const { save } = open("One\n\nTwo\n\nThree\n");
    const start = editor.state.doc.child(0).nodeSize;
    editor.commands.deleteRange({ from: start, to: start + editor.state.doc.child(1).nodeSize });
    expect(save()).toBe("One\n\nThree\n");
  });

  it("writes names and bare links without extra marks", () => {
    const { save } = open("Read https://example.com/a_b now");
    editor.commands.insertContentAt(positionAfter("now"), " with user_id");
    expect(save()).toBe("Read https://example.com/a_b now with user_id");
  });

  it("escapes a pipe typed in a table cell", () => {
    const { save } = open("| a |\n| --- |\n| b |");
    editor.commands.insertContentAt(positionAfter("b"), " | c");
    expect(save()).toContain("b \\| c");
  });
});
