import { describe, expect, it } from "vitest";

import { createHeadingSlugger, extractHeadings } from "./extract-headings";

describe("extractHeadings", () => {
  it("extracts H1 through H3 headings with stable slugs and ignores H4+", () => {
    const md = [
      "# Arquitectura y flujo",
      "Some intro paragraph.",
      "## Modelo de datos",
      "### Migración Supabase",
      "#### Detalle interno",
    ].join("\n");

    expect(extractHeadings(md)).toEqual([
      { id: "arquitectura-y-flujo", text: "Arquitectura y flujo", level: 1 },
      { id: "modelo-de-datos", text: "Modelo de datos", level: 2 },
      { id: "migracion-supabase", text: "Migración Supabase", level: 3 },
    ]);
  });

  it("ignores headings inside fenced code blocks", () => {
    const md = [
      "# Real Heading",
      "```bash",
      "# Shell comment",
      "## Not a heading",
      "```",
      "~~~md",
      "# Still code",
      "~~~",
      "## After Code",
    ].join("\n");

    expect(extractHeadings(md)).toEqual([
      { id: "real-heading", text: "Real Heading", level: 1 },
      { id: "after-code", text: "After Code", level: 2 },
    ]);
  });

  it("disambiguates duplicate headings with incremental suffixes", () => {
    const md = ["# Setup", "## Setup", "### Setup"].join("\n");

    expect(extractHeadings(md)).toEqual([
      { id: "setup", text: "Setup", level: 1 },
      { id: "setup-2", text: "Setup", level: 2 },
      { id: "setup-3", text: "Setup", level: 3 },
    ]);
  });

  it("strips inline markdown formatting without mangling snake_case identifiers", () => {
    const md = [
      "## Using `forge-cli` & **Docs** ([guide](https://example.com))",
      "## `get_shared_doc` & add_shared_doc_comment",
    ].join("\n");

    expect(extractHeadings(md)).toEqual([
      {
        id: "using-forge-cli-docs-guide",
        text: "Using forge-cli & Docs (guide)",
        level: 2,
      },
      {
        id: "get-shared-doc-add-shared-doc-comment",
        text: "get_shared_doc & add_shared_doc_comment",
        level: 2,
      },
    ]);
  });

  it("returns an empty array when there are no headings", () => {
    expect(extractHeadings("Just plain text without headings.")).toEqual([]);
  });

  it("produces matching slugs via createHeadingSlugger", () => {
    const slug = createHeadingSlugger();
    expect(slug("Overview")).toBe("overview");
    expect(slug("Overview")).toBe("overview-2");
  });
});
