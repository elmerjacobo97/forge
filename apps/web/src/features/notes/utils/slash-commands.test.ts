import { describe, expect, it } from "vitest";

import { findSlashCommands, SLASH_COMMANDS } from "./slash-commands";

function titlesFor(query: string): string[] {
  return findSlashCommands(query).map((command) => command.title);
}

describe("findSlashCommands", () => {
  it("lists every block before the user types", () => {
    expect(findSlashCommands("")).toEqual(SLASH_COMMANDS);
  });

  it("finds a block by its name, a word of it, or a keyword", () => {
    expect(titlesFor("TAB")).toEqual(["Table"]);
    expect(titlesFor("list")).toEqual(["Bulleted list", "Numbered list", "To-do list"]);
    expect(titlesFor("mermaid")).toEqual(["Diagram"]);
  });

  it("finds nothing for other text", () => {
    expect(titlesFor("xyz")).toEqual([]);
  });
});
