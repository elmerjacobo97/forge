import { describe, expect, it } from "vitest";

import { getCommentSection } from "./comment-section";
import { extractHeadings } from "./extract-headings";

const headings = extractHeadings("# Overview\n\n## Data model");

describe("getCommentSection", () => {
  it("links to the heading while it is in the doc", () => {
    expect(
      getCommentSection({ sectionId: "data-model", sectionTitle: "Data model" }, headings),
    ).toEqual({ title: "Data model", href: "#data-model" });
  });

  it("keeps the old title without a link after the heading changes", () => {
    expect(getCommentSection({ sectionId: "tables", sectionTitle: "Tables" }, headings)).toEqual({
      title: "Tables",
      href: null,
    });
  });

  it("returns null for a comment on the whole doc", () => {
    expect(getCommentSection({ sectionId: null, sectionTitle: null }, headings)).toBeNull();
  });
});
