export interface TocHeading {
  id: string;
  text: string;
  level: 1 | 2 | 3;
}

function stripInlineMarkdown(raw: string): string {
  const codeSpans: string[] = [];
  const withPlaceholders = raw.replace(/`([^`]+)`/g, (_match, code: string) => {
    const index = codeSpans.push(code) - 1;
    return `\u0000CODE${index}\u0000`;
  });

  return withPlaceholders
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/(?<![\w])__(.*?)__(?![\w])/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/(?<![\w])_([^_]+)_(?![\w])/g, "$1")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/\u0000CODE(\d+)\u0000/g, (_match, index: string) => codeSpans[Number(index)] ?? "")
    .replace(/\s+#+\s*$/, "")
    .trim();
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
