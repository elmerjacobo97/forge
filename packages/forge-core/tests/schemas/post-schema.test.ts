import { describe, expect, it } from "vitest";
import { parsePostCreateInput, parsePostUpdateInput } from "../../src/post-schema.js";

const base = { title: "Deja de usar useEffect", account: "@elmerjacobo.dev" };

describe("parsePostCreateInput", () => {
  it("keeps captions exactly as written and turns blank text into null", () => {
    const caption = "Línea 1 🧠\n\n1️⃣ paso\n\n#react ";
    expect(parsePostCreateInput({ ...base, caption, music: "  " })).toEqual({
      ...base,
      caption,
      music: null,
    });
  });

  it("requires a date for a scheduled post or a time", () => {
    expect(parsePostCreateInput({ ...base, isScheduled: true })).toEqual({
      error: "A scheduled post needs a date.",
    });
    expect(parsePostCreateInput({ ...base, scheduledTime: "12:30" })).toEqual({
      error: "A post with a time needs a date.",
    });
  });

  it.each([
    [{ scheduledOn: "2026-02-30" }, "Date must be YYYY-MM-DD."],
    [{ scheduledOn: "2026-12-24", scheduledTime: "24:00" }, "Time must be HH:MM."],
    [{ sourceUrl: "javascript:alert(1)" }, "Source must be a valid http or https URL."],
    [{ views: -1 }, "Views must be a whole number, 0 or more."],
  ])("rejects %o", (fields, error) => {
    expect(parsePostCreateInput({ ...base, ...fields })).toEqual({ error });
  });
});

describe("parsePostUpdateInput", () => {
  it("accepts a single field and rejects an empty update", () => {
    expect(parsePostUpdateInput({ scheduledOn: null })).toEqual({ scheduledOn: null });
    expect(parsePostUpdateInput({})).toEqual({ error: "Provide at least one field to update." });
  });
});
