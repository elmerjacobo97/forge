import { stripInlineMarkdown } from "@/lib/markdown-text";

export interface TocHeading {
  id: string;
  text: string;
  level: 1 | 2 | 3;
}

export function slugifyHeading(text: string): string {
  const normalized = stripInlineMarkdown(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "section";
}

export function createHeadingSlugger(): (text: string) => string {
  const counts = new Map<string, number>();

  return (text: string) => {
    const base = slugifyHeading(text);
    const seen = (counts.get(base) ?? 0) + 1;
    counts.set(base, seen);
    return seen === 1 ? base : `${base}-${seen}`;
  };
}

export function extractHeadings(markdown: string): TocHeading[] {
  const headings: TocHeading[] = [];
  const slug = createHeadingSlugger();
  let fenceChar: "`" | "~" | null = null;
  let fenceLength = 0;

  for (const line of markdown.split(/\r?\n/)) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      const char = marker[0] as "`" | "~";
      if (fenceChar === null) {
        fenceChar = char;
        fenceLength = marker.length;
      } else if (fenceChar === char && marker.length >= fenceLength) {
        fenceChar = null;
        fenceLength = 0;
      }
      continue;
    }

    if (fenceChar !== null) continue;

    const match = line.match(/^(#{1,3})\s+(.+?)\s*$/);
    if (!match) continue;

    const level = match[1].length as 1 | 2 | 3;
    const text = stripInlineMarkdown(match[2]);
    if (!text) continue;

    headings.push({
      id: slug(text),
      text,
      level,
    });
  }

  return headings;
}
